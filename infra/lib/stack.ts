import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { HttpApi, HttpMethod, HttpStage } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { CfnUserPoolGroup, UserPool, UserPoolClient } from 'aws-cdk-lib/aws-cognito';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { EmailIdentity, Identity } from 'aws-cdk-lib/aws-ses';
import { Rule, Schedule } from 'aws-cdk-lib/aws-events';
import { LambdaFunction } from 'aws-cdk-lib/aws-events-targets';
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from 'aws-cdk-lib/aws-s3';
import { BucketDeployment, Source } from 'aws-cdk-lib/aws-s3-deployment';
import {
  AllowedMethods, CachePolicy, Distribution, Function as CfFunction, FunctionCode, FunctionEventType,
  OriginRequestPolicy, ViewerProtocolPolicy,
} from 'aws-cdk-lib/aws-cloudfront';
import { HttpOrigin, S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { Certificate, CertificateValidation } from 'aws-cdk-lib/aws-certificatemanager';
import { ARecord, AaaaRecord, RecordTarget, type IHostedZone } from 'aws-cdk-lib/aws-route53';
import { CloudFrontTarget } from 'aws-cdk-lib/aws-route53-targets';
import { fileURLToPath } from 'node:url';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

/** The custom domain: added once its DNS (DnsStack) is live, since the certificate is validated through it. */
export interface SiteDomain { name: string; zone: IHostedZone }

export class KnightsStack extends Stack {
  constructor(scope: import('constructs').Construct, id: string, props?: StackProps & { domain?: SiteDomain }) {
    super(scope, id, props);

    // --- Data ---
    const table = new Table(this, 'Table', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      pointInTimeRecovery: true,
      removalPolicy: RemovalPolicy.RETAIN, // never lose game history on stack deletion
    });

    // --- Admin auth (no self sign-up; create admins with the CLI, see README) ---
    const pool = new UserPool(this, 'Admins', {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      removalPolicy: RemovalPolicy.RETAIN,
      userInvitation: {
        emailSubject: 'You have been invited to the Knights team site',
        emailBody: 'Hi! You have been invited to the team site.<br><br>Email: {username}<br>Temporary password: <b>{####}</b><br><br>Sign in with these and you will be asked to choose a new password. The temporary password works for 7 days.',
      },
    });
    // Role = group. Admins manage everything; players can check players in/out for games. No group = guest.
    new CfnUserPoolGroup(this, 'AdminsGroup', { userPoolId: pool.userPoolId, groupName: 'admins', description: 'Site administrators' });
    new CfnUserPoolGroup(this, 'PlayersGroup', { userPoolId: pool.userPoolId, groupName: 'players', description: 'Players and families: game check-in' });
    const client = new UserPoolClient(this, 'WebClient', { userPool: pool, generateSecret: false, authFlows: { userSrp: true } });

    // Player photos: separate from the site bucket so site deploys never prune them.
    const photoBucket = new Bucket(this, 'Photos', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL, removalPolicy: RemovalPolicy.RETAIN,
      // replaced or deleted photos stay recoverable for 30 days
      versioned: true, lifecycleRules: [{ noncurrentVersionExpiration: Duration.days(30) }],
      // admins upload recap voiceovers straight from the site with a signed PUT link (POST /api/audio/{gameId})
      cors: [{ allowedMethods: [HttpMethods.PUT], allowedOrigins: props?.domain ? [`https://${props.domain.name}`, `https://www.${props.domain.name}`] : ['*'], allowedHeaders: ['content-type'], maxAge: 3600 }],
    });

    // Gallery images: the bucket itself stays private (no public access, no CloudFront). Anyone viewing the
    // public gallery gets signed, 15-minute links minted by the API, so a copied link stops working soon after.
    const galleryBucket = new Bucket(this, 'Gallery', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL, encryption: BucketEncryption.S3_MANAGED, enforceSSL: true, removalPolicy: RemovalPolicy.RETAIN,
      versioned: true, lifecycleRules: [{ noncurrentVersionExpiration: Duration.days(30) }], // deleted gallery photos recoverable for 30 days
      // Lets the site's own pages read a photo they already hold a signed link for (admin: crop a tagged photo into
      // a profile photo). Access still needs the signed link; this only allows reading the response from script.
      cors: [{ allowedMethods: [HttpMethods.GET], allowedOrigins: props?.domain ? [`https://${props.domain.name}`, `https://www.${props.domain.name}`] : ['*'], maxAge: 3600 }],
    });

    // --- email: the game-day note to the captain and alternates, sent from the site's own domain ---
    const siteName = props?.domain?.name ?? 'deknightshockey.com';
    const mailFrom = `Knights Hockey <knights@${siteName}>`;
    // Easy DKIM records go into the site's hosted zone, so mail from @deknightshockey.com is signed and verified.
    if (props?.domain) new EmailIdentity(this, 'MailDomain', { identity: Identity.publicHostedZone(props.domain.zone) });
    const sendMail = new PolicyStatement({ actions: ['ses:SendEmail'], resources: ['*'] }); // sandbox: recipients are verified identities too

    // --- API ---
    const fn = new NodejsFunction(this, 'ApiFn', {
      entry: root('api/src/handler.ts'),
      runtime: Runtime.NODEJS_24_X,
      memorySize: 256,
      timeout: Duration.seconds(29), // HTTP API waits at most 30 s; large legacy imports need the headroom
      environment: { TABLE_NAME: table.tableName, PHOTO_BUCKET: photoBucket.bucketName, GALLERY_BUCKET: galleryBucket.bucketName, USER_POOL_ID: pool.userPoolId, MAIL_FROM: mailFrom, SITE_URL: `https://${siteName}` },
      bundling: { minify: true, target: 'node24' },
    });
    fn.addToRolePolicy(sendMail); // Admin → games → "send now"

    // 9 AM New York on game days. EventBridge cron is UTC, so it fires at 13:00 and 14:00 UTC and the function
    // only sends when it's 9 AM in New York (one of the two, whichever daylight saving makes it).
    const digestFn = new NodejsFunction(this, 'DigestFn', {
      entry: root('api/src/digest-handler.ts'),
      runtime: Runtime.NODEJS_24_X,
      memorySize: 256,
      timeout: Duration.seconds(60),
      environment: { TABLE_NAME: table.tableName, MAIL_FROM: mailFrom, SITE_URL: `https://${siteName}` },
      bundling: { minify: true, target: 'node24' },
    });
    table.grantReadData(digestFn);
    digestFn.addToRolePolicy(sendMail);
    new Rule(this, 'GameDayDigest', { schedule: Schedule.cron({ minute: '0', hour: '13,14' }), targets: [new LambdaFunction(digestFn)] });
    table.grantReadWriteData(fn);
    photoBucket.grantPut(fn);
    galleryBucket.grantReadWrite(fn); // read is needed so the Lambda's signed GET links work; delete for album cleanup
    fn.addToRolePolicy(new PolicyStatement({
      actions: ['cognito-idp:ListUsersInGroup', 'cognito-idp:AdminCreateUser', 'cognito-idp:AdminAddUserToGroup', 'cognito-idp:AdminDeleteUser'],
      resources: [pool.userPoolArn],
    }));

    const api = new HttpApi(this, 'Api', { createDefaultStage: false });
    // Throttle the whole API.
    new HttpStage(this, 'Stage', { httpApi: api, autoDeploy: true, throttle: { rateLimit: 25, burstLimit: 50 } });
    const integration = new HttpLambdaIntegration('Lambda', fn);
    const jwt = new HttpJwtAuthorizer('Jwt', `https://cognito-idp.${this.region}.amazonaws.com/${pool.userPoolId}`, { jwtAudience: [client.userPoolClientId] });
    // Public reads: an explicit list, so a new private route can never be exposed by a catch-all GET.
    for (const c of ['players', 'teams', 'seasons', 'content', 'games', 'posts', 'seasonstats', 'honors', 'history']) api.addRoutes({ path: `/api/${c}`, methods: [HttpMethod.GET], integration });
    // The gallery is public to view; adding, tagging and deleting photos needs a token (admins, checked in the Lambda).
    api.addRoutes({ path: '/api/gallery/{proxy+}', methods: [HttpMethod.GET], integration });
    api.addRoutes({ path: '/api/calendar.ics', methods: [HttpMethod.GET], integration }); // public schedule feed
    // Player availability (check-in) is internal: reading and writing both need a token; the Lambda checks the group.
    api.addRoutes({ path: '/api/games/{id}/checkin', methods: [HttpMethod.POST], integration, authorizer: jwt });
    api.addRoutes({ path: '/api/checkins', methods: [HttpMethod.GET], integration, authorizer: jwt });
    api.addRoutes({ path: '/api/me', methods: [HttpMethod.GET], integration, authorizer: jwt });
    // Admin-only areas: a valid token is required here, and the Lambda then enforces the group.
    const all = [HttpMethod.GET, HttpMethod.PUT, HttpMethod.POST, HttpMethod.DELETE];
    api.addRoutes({ path: '/api/gallery/{proxy+}', methods: [HttpMethod.PUT, HttpMethod.POST, HttpMethod.DELETE], integration, authorizer: jwt });
    api.addRoutes({ path: '/api/members', methods: all, integration, authorizer: jwt });
    api.addRoutes({ path: '/api/members/{proxy+}', methods: all, integration, authorizer: jwt });
    api.addRoutes({ path: '/api/{proxy+}', methods: [HttpMethod.PUT, HttpMethod.POST, HttpMethod.DELETE], integration, authorizer: jwt });

    // --- Site ---
    const bucket = new Bucket(this, 'Site', { blockPublicAccess: BlockPublicAccess.BLOCK_ALL, removalPolicy: RemovalPolicy.DESTROY, autoDeleteObjects: true });
    const spaRewrite = new CfFunction(this, 'SpaRewrite', {
      code: FunctionCode.fromInline(`function handler(e){var r=e.request;if(r.uri.indexOf('.')===-1){r.uri='/index.html';}return r;}`),
    });
    const domain = props?.domain;
    const certificate = domain && new Certificate(this, 'Cert', {
      domainName: domain.name, subjectAlternativeNames: [`www.${domain.name}`],
      validation: CertificateValidation.fromDns(domain.zone),
    });
    const dist = new Distribution(this, 'Cdn', {
      ...(domain && { domainNames: [domain.name, `www.${domain.name}`], certificate }),
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessControl(bucket),
        viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        functionAssociations: [{ function: spaRewrite, eventType: FunctionEventType.VIEWER_REQUEST }],
      },
      additionalBehaviors: {
        '/photos/*': {
          origin: S3BucketOrigin.withOriginAccessControl(photoBucket),
          viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: CachePolicy.CACHING_OPTIMIZED,
        },
        '/api/*': {
          origin: new HttpOrigin(`${api.apiId}.execute-api.${this.region}.amazonaws.com`),
          viewerProtocolPolicy: ViewerProtocolPolicy.HTTPS_ONLY,
          allowedMethods: AllowedMethods.ALLOW_ALL,
          cachePolicy: CachePolicy.CACHING_DISABLED,
          originRequestPolicy: OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER, // forwards Authorization
        },
      },
    });

    new BucketDeployment(this, 'Deploy', {
      destinationBucket: bucket,
      distribution: dist,
      distributionPaths: ['/*'],
      sources: [
        Source.asset(root('web/dist'), { exclude: ['config.json'] }),
        Source.jsonData('config.json', { apiUrl: '/api', userPoolId: pool.userPoolId, clientId: client.userPoolClientId }),
      ],
    });

    if (domain) {
      const target = RecordTarget.fromAlias(new CloudFrontTarget(dist));
      for (const recordName of [undefined, 'www']) {
        const n = recordName ? 'Www' : 'Apex';
        new ARecord(this, `${n}A`, { zone: domain.zone, recordName, target });
        new AaaaRecord(this, `${n}Aaaa`, { zone: domain.zone, recordName, target });
      }
      new CfnOutput(this, 'DomainUrl', { value: `https://${domain.name}` });
    }
    new CfnOutput(this, 'SiteUrl', { value: `https://${dist.distributionDomainName}` });
    new CfnOutput(this, 'UserPoolId', { value: pool.userPoolId });
  }
}

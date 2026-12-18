import { App } from 'aws-cdk-lib';
import { KnightsStack } from '../lib/stack';
import { DnsStack } from '../lib/dns';

const app = new App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1' };
const DOMAIN = 'deknightshockey.com';

const dns = new DnsStack(app, 'KnightsDns', { env, domain: DOMAIN });
// Turned on (cdk.json "domainLive") once Hover's nameservers point at the zone above: the certificate is validated through it.
const live = app.node.tryGetContext('domainLive') === true || app.node.tryGetContext('domainLive') === 'true';
new KnightsStack(app, 'KnightsHockey', { env, ...(live && { domain: { name: DOMAIN, zone: dns.zone } }) });

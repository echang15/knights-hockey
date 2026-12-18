import { CfnOutput, Fn, Stack, type StackProps } from 'aws-cdk-lib';
import { CnameRecord, MxRecord, PublicHostedZone } from 'aws-cdk-lib/aws-route53';
import type { Construct } from 'constructs';

/**
 * DNS for the team's domain (registered at Hover; Hover's nameservers point here).
 * Its own stack so it exists, and Hover can be pointed at it, before the site's certificate is requested.
 */
export class DnsStack extends Stack {
  readonly zone: PublicHostedZone;

  constructor(scope: Construct, id: string, props: StackProps & { domain: string }) {
    super(scope, id, props);
    this.zone = new PublicHostedZone(this, 'Zone', { zoneName: props.domain });

    // Email stays with Hover: copied from Hover's DNS before the move.
    new MxRecord(this, 'Mx', { zone: this.zone, values: [{ priority: 10, hostName: 'mx.hover.com.cust.hostedemail.com' }] });
    new CnameRecord(this, 'Mail', { zone: this.zone, recordName: 'mail', domainName: 'mail.hover.com.cust.hostedemail.com' });

    new CfnOutput(this, 'NameServers', { value: Fn.join(' ', this.zone.hostedZoneNameServers!) });
  }
}

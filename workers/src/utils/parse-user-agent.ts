export interface ParsedUA {
  emailClient: string;
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
}

export function parseUserAgent(ua: string): ParsedUA {
  const lower = ua.toLowerCase();

  let emailClient = 'Unknown';
  if (lower.includes('googleimageproxy') || lower.includes('gmail')) {
    emailClient = 'Gmail';
  } else if (lower.includes('outlook') || lower.includes('microsoft')) {
    emailClient = 'Outlook';
  } else if (lower.includes('yahoomailproxy') || lower.includes('yahoo')) {
    emailClient = 'Yahoo Mail';
  } else if (lower.includes('thunderbird')) {
    emailClient = 'Thunderbird';
  } else if (
    lower.includes('applewebkit') &&
    (lower.includes('iphone') || lower.includes('ipad') || lower.includes('macintosh'))
  ) {
    emailClient = 'Apple Mail';
  }

  let deviceType: ParsedUA['deviceType'] = 'unknown';
  if (lower.includes('ipad') || lower.includes('tablet')) {
    deviceType = 'tablet';
  } else if (lower.includes('iphone') || lower.includes('android') || lower.includes('mobile')) {
    deviceType = 'mobile';
  } else if (
    lower.includes('windows') ||
    lower.includes('macintosh') ||
    lower.includes('outlook') ||
    lower.includes('thunderbird') ||
    lower.includes('linux')
  ) {
    deviceType = 'desktop';
  }

  return { emailClient, deviceType };
}

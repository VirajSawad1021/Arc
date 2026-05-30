/**
 * GET /api/integrations/status
 * Returns which integrations are configured (env vars set + files present).
 * Used by the Settings page to show real Connected/Disconnected state.
 */
import { ok } from '@/lib/api';
import { isNotionConfigured } from '@/lib/notion';
import { isGmailConfigured } from '@/lib/gmail';
import { isTwilioConfigured } from '@/lib/twilio';
import { isFirecrawlConfigured } from '@/lib/firecrawl';
import { isCalendarConfigured } from '@/lib/gcalendar';
import { isDocsConfigured } from '@/lib/gdocs';

export async function GET() {
  const status = {
    openai:    !!process.env.OPENAI_API_KEY,
    serper:    !!process.env.SERPER_API_KEY,
    notion:    isNotionConfigured(),
    gmail:     isGmailConfigured(),
    twilio:    isTwilioConfigured(),
    slack:     !!(process.env.SLACK_BOT_TOKEN && !process.env.SLACK_BOT_TOKEN.includes('your-token')),
    firecrawl: isFirecrawlConfigured(),
    gcalendar: isCalendarConfigured(),
    gdocs:     isDocsConfigured(),
  };
  return ok(status);
}

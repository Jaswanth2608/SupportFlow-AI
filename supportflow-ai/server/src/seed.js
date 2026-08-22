/**
 * Database Seed Script for SupportFlow AI
 *
 * Inserts realistic Knowledge Base articles and sample tickets.
 * IDEMPOTENT — safe to run multiple times. Checks for existing
 * data by title (knowledge) or subject (tickets) before inserting.
 *
 * Usage:
 *   cd supportflow-ai/server
 *   node src/seed.js
 */

import 'dotenv/config';
import connectDB from './config/database.js';
import KnowledgeDocument from './models/KnowledgeDocument.js';
import Ticket from './models/Ticket.js';

// ── Knowledge Base Articles ────────────────────────────────────────

const KNOWLEDGE_ARTICLES = [
  {
    title: 'Duplicate Subscription Charge / Double Billing',
    category: 'billing',
    content: `When a customer reports being charged twice for their subscription, follow this procedure:

1. VERIFY BOTH TRANSACTIONS
   - Open the customer's billing history in the payment dashboard.
   - Locate both charge entries. Confirm that both are actual charges (not authorization holds).
   - Record the transaction IDs, amounts, and timestamps.

2. CHECK WHETHER BOTH CHARGES BELONG TO THE SAME SUBSCRIPTION PERIOD
   - Compare the billing period each charge covers.
   - If both charges cover the same period, one is a duplicate.
   - If they cover different periods, investigate further before issuing a refund.

3. IDENTIFY THE DUPLICATE TRANSACTION
   - The duplicate is typically the second charge for the same period.
   - Confirm with the customer which charge they expected and which was unexpected.

4. PROCESS THE REFUND
   - Issue a full refund for the duplicate transaction amount.
   - Use the "Refund" action in the payment dashboard.
   - Select "Duplicate charge" as the refund reason.
   - The refund will appear on the customer's statement within 5-10 business days.

5. NOTIFY THE CUSTOMER
   - Send a confirmation message explaining:
     * The duplicate charge has been identified.
     * A full refund has been issued.
     * The refund will appear within 5-10 business days.
   - Provide the refund transaction ID for their records.

PREVENTION: Check if the customer's payment method has any recurring billing issues. If duplicate charges are a pattern, escalate to the billing engineering team.`,
  },
  {
    title: 'Password Reset Procedure',
    category: 'account',
    content: `When a customer needs to reset their password:

1. Ask the customer to go to the login page and click "Forgot Password."
2. They will receive a password reset email within 2-5 minutes.
3. The reset link expires after 24 hours.
4. If the customer does not receive the email:
   - Verify the email address on file matches what they expect.
   - Ask them to check spam/junk folders.
   - Resend the reset email from the admin panel.
5. If the customer still does not receive the email:
   - Manually update their email if needed.
   - Trigger a password reset from the admin panel.
6. The new password must be at least 8 characters and include a mix of letters, numbers, and symbols.

Common issues:
- Customer using a different email than the one registered → verify account email
- Corporate email filters blocking automated emails → suggest using personal email
- Reset link expired → generate a new one`,
  },
  {
    title: 'Login Issues Troubleshooting',
    category: 'technical',
    content: `When a customer reports they cannot log in:

1. BASIC CHECKS
   - Confirm they are using the correct email address.
   - Confirm caps lock is not accidentally on.
   - Try a different browser or incognito/private mode.

2. ACCOUNT STATUS
   - Check if the account is active, suspended, or deactivated.
   - If suspended, inform the customer and provide next steps.
   - If deactivated, guide them through account recovery.

3. TWO-FACTOR AUTHENTICATION
   - If 2FA is enabled, ensure they have access to their authenticator app or backup codes.
   - If they lost access to 2FA, verify their identity and reset 2FA from the admin panel.

4. SSO/OAUTH ISSUES
   - If the customer uses SSO (Google, Microsoft), verify the SSO provider is functioning.
   - Check if their organization's SSO configuration is correct.
   - Try signing in directly with email/password if available.

5. SESSION/CACHE ISSUES
   - Clear browser cache and cookies.
   - Try a different device.

6. LAST RESORT
   - Manually reset their password from the admin panel.
   - Send them the temporary password via a secure channel.
   - Ask them to change it immediately after login.`,
  },
  {
    title: 'Subscription Cancellation Process',
    category: 'billing',
    content: `When a customer wants to cancel their subscription:

1. UNDERSTAND THE REQUEST
   - Ask why they want to cancel (churn prevention opportunity).
   - Offer alternatives: downgrade, pause, or temporary suspension.

2. CHECK ELIGIBILITY
   - If they are in a contract period, inform them of early termination fees.
   - If they prepaid, explain the refund policy (prorated or no refund).

3. PROCESS THE CANCELLATION
   - Navigate to the customer's subscription settings.
   - Click "Cancel Subscription."
   - Select the cancellation reason from the dropdown.
   - Confirm the cancellation date (immediate or end of billing period).

4. CONFIRM WITH CUSTOMER
   - Send a cancellation confirmation email.
   - Include: cancellation date, final billing date, data retention period.
   - Inform them their data will be retained for 30 days after cancellation.

5. POST-CANCELLATION
   - Their account remains accessible until the end of the billing period.
   - After that, their account is downgraded to the free tier.
   - Data is retained for 30 days in case they want to reactivate.`,
  },
  {
    title: 'Payment Failed / Declined Card',
    category: 'billing',
    content: `When a customer's payment fails or their card is declined:

1. IDENTIFY THE FAILURE REASON
   - Common reasons: insufficient funds, expired card, bank declined, incorrect card details.
   - Check the payment gateway error code for specifics.

2. GUIDE THE CUSTOMER
   - Ask them to verify their card details (number, expiration, CVV).
   - Suggest they contact their bank to authorize the transaction.
   - Recommend trying a different payment method.

3. UPDATE PAYMENT METHOD
   - If they want to update their card, guide them to Settings > Billing > Payment Methods.
   - They can add a new card and set it as the default.

4. RETRY THE PAYMENT
   - After updating, trigger a manual payment retry.
   - The system will automatically retry failed payments up to 3 times over 7 days.

5. ESCALATION
   - If the customer has been through multiple failed payment cycles, escalate to the billing team.
   - Check if there's a systemic issue with their payment provider.

6. GRACE PERIOD
   - Customers have a 7-day grace period after a failed payment before service is suspended.
   - During this period, all features remain accessible.`,
  },
  {
    title: 'Account Verification Process',
    category: 'account',
    content: `When a customer needs to verify their account:

1. EMAIL VERIFICATION
   - New accounts receive a verification email upon registration.
   - The verification link expires after 48 hours.
   - If expired, they can request a new one from the login page.

2. IDENTITY VERIFICATION (for high-value accounts)
   - Required when changing account ownership, billing info, or recovering access.
   - Acceptable documents: government-issued ID, utility bill, bank statement.
   - Verification is reviewed within 24-48 business hours.

3. PHONE VERIFICATION
   - Some features require phone number verification via SMS code.
   - The code expires after 10 minutes.
   - Customers can request up to 3 codes per hour.

4. VERIFICATION TROUBLESHOOTING
   - If verification email not received: check spam, whitelist our domain, try a different email.
   - If phone code not received: check carrier issues, ensure correct phone number, try voice call option.`,
  },
  {
    title: 'Getting Started / Onboarding Guide',
    category: 'onboarding',
    content: `Welcome to SupportFlow AI! Here's how to get started:

1. COMPLETE YOUR PROFILE
   - Go to Settings > Profile and fill in your name, company, and time zone.
   - Upload a profile picture (optional but recommended).

2. CONNECT YOUR TOOLS
   - Integrate your help desk, CRM, or email in Settings > Integrations.
   - Supported platforms: Zendesk, Freshdesk, Intercom, Salesforce, Gmail, Outlook.

3. SET UP YOUR TEAM
   - Invite team members from Settings > Team.
   - Assign roles: Admin, Agent, or Viewer.
   - Admins can manage billing and settings. Agents handle tickets. Viewers have read-only access.

4. CONFIGURE AI SETTINGS
   - Go to Settings > AI Configuration.
   - Set your preferred AI confidence threshold (default: 70%).
   - Choose which categories the AI should auto-handle vs. escalate.

5. CREATE YOUR FIRST TICKET
   - Click "New Ticket" from the dashboard.
   - Fill in subject, description, category, and priority.
   - The AI will analyze and suggest a resolution.

6. EXPLORE THE KNOWLEDGE BASE
   - Upload your existing support documentation in Knowledge Base.
   - The AI uses these articles to suggest resolutions.
   - Categories: general, technical, billing, onboarding, compliance, security.`,
  },
  {
    title: 'Security: Account Compromise Response',
    category: 'security',
    content: `If a customer suspects their account has been compromised:

1. IMMEDIATE ACTIONS
   - Lock the account immediately from the admin panel.
   - Terminate all active sessions.
   - Reset the account password.

2. ASSESS THE DAMAGE
   - Review recent login history and IP addresses.
   - Check for unauthorized changes (email, billing, team members).
   - Review API key activity and revoke if necessary.

3. SECURE THE ACCOUNT
   - Enable mandatory 2FA for the account.
   - Generate new API keys if any were exposed.
   - Update any integrations that may have been affected.

4. NOTIFY THE CUSTOMER
   - Inform them of the breach timeline and what was accessed.
   - Provide steps to secure their account.
   - Offer a security review of their account settings.

5. DOCUMENT AND ESCALATE
   - Create a detailed incident report.
   - Escalate to the security team for further investigation.
   - If customer data was accessed, follow GDPR/data breach notification procedures.`,
  },
  {
    title: 'API Integration Errors and Webhooks',
    category: 'technical',
    content: `Common API integration issues and how to resolve them:

1. AUTHENTICATION ERRORS (401/403)
   - Verify the API key is valid and not expired.
   - Check that the API key has the required permissions.
   - Ensure the Authorization header format is correct: "Bearer <api_key>".

2. RATE LIMITING (429)
   - Our API allows 100 requests per minute per API key.
   - Implement exponential backoff in your integration.
   - Check the X-RateLimit-Remaining header.

3. WEBHOOK DELIVERY FAILURES
   - Ensure your webhook endpoint returns a 2xx status within 10 seconds.
   - Check that your endpoint is publicly accessible (no localhost).
   - Verify the webhook secret for payload validation.

4. DATA FORMAT ERRORS (400)
   - Ensure Content-Type is set to "application/json".
   - Validate JSON format before sending.
   - Check required fields in our API documentation.

5. TIMEOUT ISSUES
   - Our API has a 30-second timeout for all endpoints.
   - For long-running operations, use our async/batch API endpoints.
   - Implement client-side retry logic with exponential backoff.

6. CORS ERRORS
   - Our API supports CORS for browser-based integrations.
   - Ensure your domain is whitelisted in the API settings.`,
  },
  {
    title: 'Data Export and GDPR Compliance',
    category: 'compliance',
    content: `When a customer requests data export or deletion under GDPR:

1. DATA EXPORT REQUEST
   - Customer can request a copy of all their data from Settings > Privacy > Export Data.
   - The export includes: profile, tickets, messages, billing history, and activity logs.
   - Export is available in CSV and JSON formats.
   - Processing time: up to 72 hours for large datasets.

2. DATA DELETION REQUEST (Right to Erasure)
   - Customer can request account deletion from Settings > Privacy > Delete Account.
   - Before deletion:
     * Check for active subscriptions (must be cancelled first).
     * Check for legal holds or compliance requirements.
   - After deletion:
     * Personal data is permanently removed within 30 days.
     * Anonymized analytics data may be retained.
     * Backup copies are purged within 90 days.

3. DATA RECTIFICATION
   - Customers can update their personal information from Settings > Profile.
   - For data held in tickets or logs, submit a rectification request.

4. DATA PORTABILITY
   - Customers can request data in a machine-readable format.
   - Supported formats: JSON, CSV, XML.

5. DOCUMENTATION
   - Log all GDPR requests in the compliance dashboard.
   - Retain request records for 3 years for audit purposes.`,
  },
  {
    title: 'Subscription Plan Upgrade and Downgrade',
    category: 'billing',
    content: `When a customer wants to change their subscription plan:

UPGRADE:
1. Guide them to Settings > Billing > Change Plan.
2. Select the new plan. The upgrade takes effect immediately.
3. Prorated charges are calculated for the remainder of the current billing period.
4. The customer is charged the difference immediately.

DOWNGRADE:
1. Guide them to Settings > Billing > Change Plan.
2. Select the new plan. The downgrade takes effect at the end of the current billing period.
3. No refund for the current period. The new pricing applies next cycle.
4. Features from the higher plan are removed on the downgrade date.

IMPORTANT NOTES:
- Check if the customer is in a contract period — some contracts prohibit mid-term downgrades.
- Enterprise plans require contacting the sales team for changes.
- Feature availability differs between plans. Inform the customer of what they'll lose/gain.
- Team member limits apply. If they exceed the new plan's limit, they'll need to remove members first.`,
  },
  {
    title: 'System Status and Known Outages',
    category: 'technical',
    content: `When a customer reports a potential outage or system issue:

1. CHECK SYSTEM STATUS
   - Visit status.supportflow.io for real-time system status.
   - Check if there are any ongoing incidents or maintenance windows.
   - Review the last 24 hours for any resolved incidents.

2. TROUBLESHOOT THE ISSUE
   - Ask the customer to describe the exact error message or behavior.
   - Determine if it's affecting all users or just this customer.
   - Check if the issue is browser-specific or device-specific.

3. COMMON RESOLUTIONS
   - Clear browser cache and cookies.
   - Try a different browser (Chrome, Firefox, Edge).
   - Disable browser extensions that might interfere.
   - Check internet connection stability.

4. IF IT'S A KNOWN ISSUE
   - Inform the customer about the ongoing incident.
   - Provide an estimated time for resolution if available.
   - Offer to notify them when the issue is resolved.

5. ESCALATION
   - If the issue is not listed on the status page, escalate to the engineering team.
   - Include: customer's account ID, browser/device info, error messages, and timestamps.`,
  },
  {
    title: 'Team Member Management',
    category: 'onboarding',
    content: `Managing team members in SupportFlow AI:

1. INVITING TEAM MEMBERS
   - Go to Settings > Team > Invite Member.
   - Enter their email address and assign a role.
   - They'll receive an invitation email with a link to join.
   - The invitation expires after 7 days.

2. ROLES AND PERMISSIONS
   - Admin: Full access to all settings, billing, and team management.
   - Agent: Can view and respond to tickets, access the knowledge base.
   - Viewer: Read-only access to tickets and analytics.

3. REMOVING TEAM MEMBERS
   - Go to Settings > Team > Members.
   - Click the three-dot menu next to the member.
   - Select "Remove from Team."
   - They'll lose access immediately.

4. TRANSFERRING OWNERSHIP
   - Only the current owner can transfer ownership.
   - Go to Settings > Team > Transfer Ownership.
   - The new owner must accept the transfer.

5. LIMITS
   - Free plan: up to 3 team members.
   - Pro plan: up to 15 team members.
   - Enterprise: unlimited team members.`,
  },
  {
    title: 'API Rate Limits and Quotas',
    category: 'technical',
    content: `Understanding API rate limits and quotas:

RATE LIMITS (per API key):
- Standard: 100 requests per minute.
- Pro: 500 requests per minute.
- Enterprise: 2000 requests per minute.

QUOTAS (per account):
- Tickets API: 10,000 requests per day.
- Knowledge Base API: 5,000 requests per day.
- Analytics API: 1,000 requests per day.
- AI Analysis API: 500 requests per day.

HANDLING RATE LIMITS:
- Check the X-RateLimit-Remaining and X-RateLimit-Reset headers.
- Implement exponential backoff: wait 1s, 2s, 4s, 8s between retries.
- Cache frequently accessed data to reduce API calls.

MONITORING:
- View usage in Settings > API > Usage Dashboard.
- Set up alerts for approaching quota limits.
- Request quota increases through the support team.`,
  },
];

// ── Sample Tickets ─────────────────────────────────────────────────

// Fixed customer IDs for seed data (consistent across runs)
const CUSTOMER_SEED_ID = 'seed-customer-001';
const CUSTOMER_SEED_NAME = 'Alex Johnson';
const CUSTOMER_SEED_EMAIL = 'alex.johnson@example.com';

const AGENT_SEED_ID = 'seed-agent-001';
const AGENT_SEED_NAME = 'Sarah Chen';
const AGENT_SEED_EMAIL = 'sarah.chen@supportflow.io';

const SAMPLE_TICKETS = [
  {
    subject: 'Charged twice for my subscription',
    description: 'I was charged twice for my monthly subscription this billing cycle. Both charges appeared on my credit card statement on the same date for the same amount. This is a duplicate charge and I need a refund for one of them.',
    category: 'billing',
    priority: 'medium',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.82,
    ai_summary: 'Customer reports duplicate subscription charge on credit card. Two identical charges on the same date for the same amount. Requires billing investigation and refund processing.',
    ai_resolution: 'Verify both transactions in payment dashboard, confirm they cover the same subscription period, process refund for the duplicate charge, and notify customer of refund timeline.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'I was charged twice for my subscription. Both charges are $49.99 on my statement dated March 15.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'Thank you for reporting this. I can see both charges in our system. One appears to be a duplicate. I\'ve processed a refund of $49.99 which will appear on your statement within 5-10 business days.' },
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Thank you, I can see the refund has been initiated. Appreciate the quick response.' },
    ],
  },
  {
    subject: 'Cannot log in to my account',
    description: 'I\'m trying to log in but it keeps saying "Invalid credentials" even though I\'m sure my password is correct. I\'ve tried resetting my password but the reset email never arrives.',
    category: 'technical',
    priority: 'high',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.78,
    ai_summary: 'Customer unable to log in, password reset email not received. Possible email delivery issue or account configuration problem.',
    ai_resolution: 'Verify the email address on file, check spam filters, resend password reset from admin panel, or manually reset the password.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'I can\'t log in. I\'ve tried resetting my password 3 times but no email comes through. My email is alex.johnson@example.com.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'I\'ve verified your email address and it matches our records. I\'ve manually triggered a password reset. Please check your inbox (and spam folder) for the reset link.' },
    ],
  },
  {
    subject: 'Payment failed for annual renewal',
    description: 'My annual subscription renewal failed. I got an email saying my payment was declined. I think it\'s because I got a new credit card and forgot to update it.',
    category: 'billing',
    priority: 'medium',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.85,
    ai_summary: 'Customer payment failed due to expired/changed credit card. Need to update payment method and retry the charge.',
    ai_resolution: 'Guide customer to update payment method in Settings > Billing, then trigger manual payment retry.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'My annual renewal payment failed. I just realized I got a new card last month and didn\'t update it here.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'No problem! Please go to Settings > Billing > Payment Methods and update your card details. Once updated, let me know and I\'ll manually trigger the renewal charge.' },
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Updated my card. Can you retry the payment now?' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'Done! The payment has been processed successfully. Your subscription is now renewed for another year. You\'ll receive a confirmation email shortly.' },
    ],
  },
  {
    subject: 'Request to cancel subscription',
    description: 'I want to cancel my subscription. I\'m not using the service anymore and would like to stop being charged. Please process the cancellation.',
    category: 'billing',
    priority: 'low',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.72,
    ai_summary: 'Customer requesting subscription cancellation due to non-usage. Follow standard cancellation procedure and check for churn prevention opportunities.',
    ai_resolution: 'Process cancellation at end of billing period, confirm via email, inform about 30-day data retention policy.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Please cancel my subscription. I\'m not using it anymore.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'I\'m sorry to see you go. I\'ve scheduled your subscription to cancel at the end of your current billing period (March 31). Your access will continue until then. Your data will be retained for 30 days in case you change your mind.' },
    ],
  },
  {
    subject: 'Login page shows blank white screen',
    description: 'When I go to the login page, I see a blank white screen. The page doesn\'t load at all. I\'ve tried Chrome and Firefox, same issue. I\'m on Windows 11.',
    category: 'technical',
    priority: 'high',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.80,
    ai_summary: 'Customer experiencing blank white screen on login page across multiple browsers. Likely a browser compatibility or JavaScript rendering issue.',
    ai_resolution: 'Suggest clearing cache, disabling extensions, checking browser console for errors. If persistent, escalate to engineering.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'The login page is just a blank white screen. Nothing loads. Happens in both Chrome and Firefox.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'This sounds like a rendering issue. Could you try: 1) Clear your browser cache and cookies, 2) Disable any ad blockers or extensions temporarily, 3) Check if JavaScript is enabled in your browser settings. Let me know if that helps.' },
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Disabling my ad blocker fixed it! Thanks for the help.' },
    ],
  },
  {
    subject: 'Need to verify my account email',
    description: 'I registered a few days ago but never received the verification email. I can\'t access any features without verifying my account. My email is alex.johnson@example.com.',
    category: 'account',
    priority: 'medium',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.88,
    ai_summary: 'New customer unable to verify account because verification email was never received. Likely email delivery issue.',
    ai_resolution: 'Resend verification email, check spam folder, whitelist sender domain, or manually verify from admin panel.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'I signed up 3 days ago but never got the verification email. Can you resend it?' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'I\'ve resent the verification email. Please check your inbox and spam folder. If you still don\'t receive it within 5 minutes, let me know and I can manually verify your account.' },
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Got it this time! Verified successfully.' },
    ],
  },
  {
    subject: 'Feature request: dark mode support',
    description: 'It would be great if you could add a dark mode option. I work late hours and the bright white interface is hard on my eyes. Many other tools offer this nowadays.',
    category: 'feature_request',
    priority: 'low',
    status: 'open',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.65,
    ai_summary: 'Customer requesting dark mode feature for the application. Feature request for UI/UX improvement.',
    ai_resolution: 'Acknowledge the request, log it in the feature request backlog, and inform the customer about the product roadmap.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Please add dark mode! The white background is really hard on my eyes at night.' },
    ],
  },
  {
    subject: 'Two-factor authentication not working',
    description: 'I enabled 2FA on my account last week but now I can\'t log in. My authenticator app generates codes but they\'re always rejected. I think the time on my phone might be wrong.',
    category: 'security',
    priority: 'high',
    status: 'open',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.70,
    ai_summary: 'Customer unable to log in due to 2FA code rejection. Likely time sync issue between authenticator app and server.',
    ai_resolution: 'Check authenticator time sync, provide backup codes if available, or reset 2FA from admin panel after identity verification.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'My 2FA codes are always wrong even though I just generated them. My phone time might be off.' },
    ],
  },
  {
    subject: 'Duplicate charge on monthly subscription',
    description: 'I noticed two identical charges for my monthly subscription on the same billing date. Both transactions were for $49.99 and belonged to the same subscription period. Please refund the duplicate payment.',
    category: 'billing',
    priority: 'medium',
    status: 'resolved',
    customer_name: CUSTOMER_SEED_NAME,
    customer_email: CUSTOMER_SEED_EMAIL,
    ai_confidence: 0.84,
    ai_summary: 'Duplicate subscription charge was verified by comparing both transactions. Both charges belonged to the same billing period, one transaction was identified as a duplicate, and a refund was processed.',
    ai_resolution: 'Verify both transactions in the payment dashboard, confirm they cover the same subscription period, identify the duplicate, and process a refund.',
    messages: [
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'I was charged twice for my monthly subscription and need help with a duplicate payment.' },
      { sender_id: AGENT_SEED_ID, sender_name: AGENT_SEED_NAME, sender_role: 'agent', content: 'We verified both transactions and confirmed that one was a duplicate charge for the same subscription period. A refund has been initiated for the duplicate payment.' },
      { sender_id: CUSTOMER_SEED_ID, sender_name: CUSTOMER_SEED_NAME, sender_role: 'customer', content: 'Thank you for resolving the duplicate charge.' },
    ],
  },
];

// ── Seed Functions ─────────────────────────────────────────────────

/**
 * Seed knowledge base articles. Uses title as a unique key —
 * skips any article whose title already exists.
 */
async function seedKnowledge() {
  let inserted = 0;
  let skipped = 0;

  for (const article of KNOWLEDGE_ARTICLES) {
    const existing = await KnowledgeDocument.findOne({ title: article.title }).lean();
    if (existing) {
      skipped++;
      continue;
    }

    await KnowledgeDocument.create({
      title: article.title,
      content: article.content,
      category: article.category,
    });
    inserted++;
  }

  return { inserted, skipped };
}

/**
 * Seed sample tickets. Uses subject as a unique key —
 * skips any ticket whose subject already exists.
 * Does NOT delete or modify existing user-created tickets.
 */
async function seedTickets() {
  let inserted = 0;
  let skipped = 0;

  for (const ticket of SAMPLE_TICKETS) {
    const existing = await Ticket.findOne({ subject: ticket.subject }).lean();
    if (existing) {
      skipped++;
      continue;
    }

    await Ticket.create({
      subject: ticket.subject,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      customer_id: CUSTOMER_SEED_ID,
      customer_name: ticket.customer_name,
      customer_email: ticket.customer_email,
      assigned_agent: AGENT_SEED_ID,
      assigned_agent_name: AGENT_SEED_NAME,
      assigned_agent_email: AGENT_SEED_EMAIL,
      ai_confidence: ticket.ai_confidence,
      ai_summary: ticket.ai_summary,
      ai_resolution: ticket.ai_resolution,
      messages: ticket.messages || [],
    });
    inserted++;
  }

  return { inserted, skipped };
}

// ── Main ───────────────────────────────────────────────────────────

async function main() {
  console.log('');
  console.log('========================================');
  console.log('🌱 SupportFlow AI — Database Seed');
  console.log('========================================');
  console.log('');

  try {
    await connectDB();
    console.log('');

    const knowledge = await seedKnowledge();
    console.log(`📚 Knowledge articles inserted: ${knowledge.inserted}`);
    console.log(`   Existing articles skipped:    ${knowledge.skipped}`);

    const tickets = await seedTickets();
    console.log(`🎫 Sample tickets inserted:     ${tickets.inserted}`);
    console.log(`   Existing tickets skipped:     ${tickets.skipped}`);

    console.log('');
    console.log('========================================');
    console.log('✅ Seed complete');
    console.log('========================================');
    console.log('');
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  } finally {
    const mongoose = await import('mongoose');
    await mongoose.default.disconnect();
  }
}

main();

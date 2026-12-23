import {
  ArrowLeft,
  Calendar,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ShaderBackdrop } from './ShaderBackdrop';
import { SlateLogo } from './SlateLogo';
import type { ShaderVariant } from '../types/planner';
import type { ThemeDefinition } from '../lib/themes';

export type LegalPageKind = 'privacy' | 'terms' | 'contact';

interface LegalPageProps {
  page: LegalPageKind;
  theme: ThemeDefinition;
  shaderStyle: ShaderVariant;
  shaderSpeed: number;
  onSwitchPage: (next: LegalPageKind) => void;
  onBack: () => void;
}

const EFFECTIVE_DATE = 'December 23, 2026';
const CONTACT_EMAIL = 'en23cs301285@medicaps.ac.in';
const GITHUB_URL = 'https://github.com/DakshMangal0508';
const REPO_URL = 'https://github.com/DakshMangal0508/Slate';
const ISSUES_URL = 'https://github.com/DakshMangal0508/Slate/issues';

export function LegalPage({
  page,
  theme,
  shaderStyle,
  shaderSpeed,
  onSwitchPage,
  onBack,
}: LegalPageProps) {
  const isPrivacy = page === 'privacy';
  const isTerms = page === 'terms';
  const isContact = page === 'contact';

  const navItems: { id: LegalPageKind; label: string }[] = [
    { id: 'privacy', label: 'Privacy Policy' },
    { id: 'terms', label: 'Terms of Service' },
    { id: 'contact', label: 'Contact Us' },
  ];

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-bg text-text">
      <ShaderBackdrop
        variant={shaderStyle}
        colors={theme.shaderColors}
        speed={Math.max(0.14, shaderSpeed * 0.6)}
        distortion={0.75}
        swirl={0.55}
        opacity={0.42}
        className="pointer-events-none fixed inset-0 z-0"
      />
      <div className="surface-grain pointer-events-none fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col px-5 py-8 sm:px-8 sm:py-12">
        {/* Top bar */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-ghost inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Slate
            </button>
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 text-sm font-semibold tracking-tight text-text transition hover:opacity-80"
            >
              <SlateLogo size={22} />
              <span className="font-display">Slate</span>
            </button>
          </div>

          <nav
            aria-label="Legal and contact pages"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border/70 bg-surface/65 p-1 backdrop-blur-md"
          >
            {navItems.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSwitchPage(item.id)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-accent text-accent-fg shadow-sm'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Document surface */}
        <motion.main
          key={page}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="bento-card select-text flex-1 space-y-8 p-6 sm:p-10"
        >
          <div className="space-y-3 border-b border-border/60 pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-accent">
              {isPrivacy ? (
                <ShieldCheck className="h-4 w-4" />
              ) : isTerms ? (
                <FileText className="h-4 w-4" />
              ) : (
                <User className="h-4 w-4" />
              )}
              <span>{isContact ? 'Support & Feedback' : `Effective ${EFFECTIVE_DATE}`}</span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">
              {isPrivacy
                ? 'Privacy Policy'
                : isTerms
                ? 'Terms of Service'
                : 'Contact Us'}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              {isPrivacy
                ? 'Slate is designed to keep your personal planning data private, portable, and under your control. This policy explains what we collect, how optional calendar sync works, and how to export or permanently delete your data.'
                : isTerms
                ? 'These terms govern your use of Slate across web and desktop. We keep them concise and plain-language so you know what to expect when using the app.'
                : 'Meet the builder behind Slate, report bugs, ask questions about calendar sync, or send feedback directly.'}
            </p>
          </div>

          {isPrivacy ? (
            <PrivacyContent />
          ) : isTerms ? (
            <TermsContent />
          ) : (
            <ContactContent />
          )}
        </motion.main>

        {/* Footer */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-muted">
          <span>© 2026 Slate</span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onSwitchPage('privacy');
              }}
              className="transition hover:text-text"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onSwitchPage('terms');
              }}
              className="transition hover:text-text"
            >
              Terms of Service
            </a>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onSwitchPage('contact');
              }}
              className="inline-flex items-center gap-1 transition hover:text-text"
            >
              <Mail className="h-3.5 w-3.5" />
              Contact Us
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <h2 className="font-display flex items-center gap-2 text-lg font-semibold tracking-tight text-text">
        {icon}
        {title}
      </h2>
      <div className="space-y-2.5 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}

function PrivacyContent() {
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-well rounded-2xl p-4">
          <Lock className="mb-2 h-4 w-4 text-accent" />
          <div className="text-xs font-semibold text-text">No ads or tracking</div>
          <p className="mt-1 text-xs text-muted">
            Slate does not sell your data, show ads, or embed third-party ad trackers.
          </p>
        </div>
        <div className="surface-well rounded-2xl p-4">
          <Calendar className="mb-2 h-4 w-4 text-water" />
          <div className="text-xs font-semibold text-text">Server-locked tokens</div>
          <p className="mt-1 text-xs text-muted">
            OAuth tokens and iCloud passwords stay strictly on the backend and never enter the browser.
          </p>
        </div>
        <div className="surface-well rounded-2xl p-4">
          <Trash2 className="mb-2 h-4 w-4 text-danger" />
          <div className="text-xs font-semibold text-text">Export &amp; delete anytime</div>
          <p className="mt-1 text-xs text-muted">
            Download JSON or Markdown backups or permanently erase your account from Settings.
          </p>
        </div>
      </div>

      <Section title="1. Information you provide">
        <p>
          If you use Slate in local guest mode, your workspace is stored only in your browser or
          device storage and is not uploaded to our servers.
        </p>
        <p>
          If you create a cloud account, we store your account email address, optional display name,
          and authentication records via Supabase Auth, along with the planner items you create so
          they can sync across devices:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Tasks, subtasks, tags, priorities, completion states, and recurring rules</li>
          <li>Time blocks, daily journals, quick notes, habits, water logs, and bookshelf items</li>
          <li>Templates, focus map goals, theme, font pairing, and reminder preferences</li>
        </ul>
      </Section>

      <Section title="2. Calendar integrations and Google API Limited Use">
        <p>
          Calendar syncing is entirely optional. When you explicitly connect an external calendar,
          Slate requests only the access needed to display and optionally sync your schedule:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-text">Google Calendar (OAuth 2.0):</strong> Requests{' '}
            <code className="font-mono text-xs text-text">calendar.readonly</code> and{' '}
            <code className="font-mono text-xs text-text">calendar.events</code> when you connect
            your account, so Slate can list your selected calendars, pull events into Today and Week
            views, and push, update, or remove Slate focus blocks when you choose two-way sync.
          </li>
          <li>
            <strong className="text-text">Microsoft Outlook (OAuth 2.0):</strong> Requests Microsoft
            Graph <code className="font-mono text-xs text-text">Calendars.Read</code> and{' '}
            <code className="font-mono text-xs text-text">Calendars.ReadWrite</code> when you
            connect your account, so Slate can read selected calendars and sync Slate focus blocks
            back when you choose two-way sync.
          </li>
          <li>
            <strong className="text-text">Apple Calendar (iCloud CalDAV):</strong> Connects using an
            app-specific password that you generate in your Apple Account settings.
          </li>
          <li>
            <strong className="text-text">iCal feeds and .ics imports:</strong> Feed URLs are
            fetched only to import calendar events into your planner. Local{' '}
            <code className="font-mono text-xs text-text">.ics</code> files are parsed directly on
            your device.
          </li>
        </ul>
        <div className="surface-well mt-3 rounded-2xl border border-accent/25 p-4 text-xs leading-relaxed text-text">
          <strong className="block font-semibold text-accent">
            Google API Services User Data Policy (Limited Use)
          </strong>
          Slate&apos;s use and transfer of information received from Google APIs will adhere to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. We never use Google Calendar data to serve
          advertisements, sell data to third parties, or train generalized AI or machine-learning
          models.
        </div>
      </Section>

      <Section title="3. How we store and protect your data">
        <p>
          Cloud data is stored in Supabase (PostgreSQL) with Row-Level Security (RLS) so each
          account can access only its own rows. External calendar tokens and iCloud CalDAV
          credentials are kept in dedicated server-side tables with public, anonymous, and browser
          client access revoked, reachable only by authenticated backend Edge Functions.
        </p>
        <p>
          Fonts are loaded from Google Fonts when you use Slate online. No advertising networks,
          session-replay scripts, or cross-site analytics trackers are included.
        </p>
      </Section>

      <Section title="4. Data retention, export, and deletion">
        <p>
          Your data stays in your account for as long as you keep it active. You can export a full
          copy anytime from <strong className="text-text">Settings → Rhythm → Export JSON</strong>{' '}
          or <strong className="text-text">Export Markdown</strong>.
        </p>
        <p>
          You can disconnect any calendar immediately from{' '}
          <strong className="text-text">Settings → Calendars</strong>, which deletes its stored
          tokens and synced events from Slate. You can also revoke Slate&apos;s access at any time
          from your Google Account or Microsoft Account security settings.
        </p>
        <p>
          To permanently erase your Slate cloud account, tasks, synced events, and stored tokens,
          open <strong className="text-text">Settings → Account → Delete account</strong>, type{' '}
          <code className="font-mono text-xs text-text">DELETE</code>, and hold the confirmation
          button.
        </p>
      </Section>

      <Section title="5. Children's privacy">
        <p>
          Slate is not directed to children under 13, and we do not knowingly collect personal
          information from children under 13. If you believe a child has submitted personal data,
          contact us and we will remove it promptly.
        </p>
      </Section>

      <Section title="6. Changes and contact">
        <p>
          If we make material updates to this policy, we will update the effective date at the top
          of this page. Questions or privacy requests can be sent to{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium text-accent underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <Section title="1. Accepting these terms">
        <p>
          By accessing or using Slate on the web or desktop, you agree to these Terms of Service. If
          you do not agree, please stop using the app.
        </p>
      </Section>

      <Section title="2. What Slate provides">
        <p>
          Slate is a personal daily planning workspace that combines tasks, time blocks, habit
          tracking, hydration logs, journals, notes, bookshelf tracking, and optional third-party
          calendar synchronization. Slate works offline in local mode and supports optional cloud
          sync through Supabase.
        </p>
      </Section>

      <Section title="3. Accounts and security">
        <p>
          When you create a cloud account, you are responsible for maintaining the confidentiality
          of your login credentials and for activity under your account. Please use an email address
          you control so you can receive password reset links and account notices.
        </p>
      </Section>

      <Section title="4. Your content and ownership">
        <p>
          You retain 100% ownership of the tasks, notes, journals, and other content you create in
          Slate. You grant us only the limited right to store, process, and display that content as
          needed to operate Slate and sync it across your own devices.
        </p>
        <p>
          The Slate name, Stepped Terraces logo, interface design, and source code remain owned by
          their respective creator under the repository license.
        </p>
      </Section>

      <Section title="5. Third-party calendar services">
        <p>
          Connecting Google Calendar, Microsoft Outlook, Apple iCloud Calendar, or an external iCal
          feed is optional. Your use of those services remains subject to their respective terms and
          privacy policies. We are not responsible for outages, rate limits, or changes made by
          external calendar providers.
        </p>
      </Section>

      <Section title="6. Acceptable use">
        <ul className="list-disc space-y-1 pl-5">
          <li>Do not attempt to access another user&apos;s account, tokens, or workspace data.</li>
          <li>Do not abuse backend functions, APIs, or calendar sync endpoints.</li>
          <li>Do not use Slate to store or distribute unlawful or harmful content.</li>
        </ul>
      </Section>

      <Section title="7. Availability, backups, and disclaimers">
        <p>
          Slate is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of
          any kind, express or implied. While we work to keep cloud sync reliable and secure, we
          recommend exporting periodic JSON or Markdown backups of important records from Settings.
        </p>
        <p>
          To the fullest extent permitted by law, Slate and its creator are not liable for indirect,
          incidental, or consequential damages, or for loss of data arising from use of the app or
          third-party service outages.
        </p>
      </Section>

      <Section title="8. Termination and account deletion">
        <p>
          You may stop using Slate and delete your account at any time from{' '}
          <strong className="text-text">Settings → Account</strong>. We may suspend or terminate
          access if an account is used to violate these terms or threaten the security of the
          service.
        </p>
      </Section>

      <Section title="9. Changes and contact">
        <p>
          We may update these terms as Slate evolves and will update the effective date above when
          we do. Continued use after updates constitutes acceptance. For questions, contact{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-medium text-accent underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </>
  );
}

function ContactContent() {
  const [topic, setTopic] = useState<'Feedback' | 'Bug report' | 'Calendar sync' | 'Privacy request' | 'Other'>('Feedback');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const emailTimerRef = useRef<number | null>(null);
  const msgTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (emailTimerRef.current) window.clearTimeout(emailTimerRef.current);
      if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
    };
  }, []);

  const composedSubject = `[Slate ${topic}] ${subject.trim() || 'Hello Daksh'}`;
  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    composedSubject
  )}&body=${encodeURIComponent(body.trim())}`;

  const copyText = async (text: string, which: 'email' | 'msg') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'email') {
        setCopiedEmail(true);
        if (emailTimerRef.current) window.clearTimeout(emailTimerRef.current);
        emailTimerRef.current = window.setTimeout(() => setCopiedEmail(false), 1800);
      } else {
        setCopiedMsg(true);
        if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
        msgTimerRef.current = window.setTimeout(() => setCopiedMsg(false), 1800);
      }
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <>
      {/* Author card */}
      <div className="surface-well flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-surface/80 shadow-sm">
            <SlateLogo size={38} motionMode="hover" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold tracking-tight text-text">
              Daksh Mangal
            </h2>
            <p className="text-xs font-medium text-accent">
              Creator of Slate
            </p>
            <p className="max-w-md text-xs leading-relaxed text-muted">
              Designing and engineering Slate as a calm, offline-first daily planner across web,
              desktop, and mobile.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost inline-flex items-center gap-1.5 text-xs"
          >
            <Code2 className="h-3.5 w-3.5" />
            GitHub
            <ExternalLink className="h-3 w-3 opacity-60" />
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-primary inline-flex items-center gap-1.5 text-xs"
          >
            View repo
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Direct contact channels */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="surface-well flex flex-col justify-between gap-3 rounded-2xl p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-text">
              <Mail className="h-4 w-4 text-accent" />
              Email directly
            </div>
            <p className="break-all font-mono text-xs text-muted">{CONTACT_EMAIL}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="btn-ghost inline-flex items-center gap-1.5 text-xs"
            >
              Open mail app
            </a>
            <button
              type="button"
              onClick={() => copyText(CONTACT_EMAIL, 'email')}
              className="btn-ghost inline-flex items-center gap-1.5 text-xs"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-success" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy email
                </>
              )}
            </button>
          </div>
        </div>

        <div className="surface-well flex flex-col justify-between gap-3 rounded-2xl p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-text">
              <MessageSquare className="h-4 w-4 text-water" />
              GitHub Issues
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Found a bug or want to suggest a feature? Open an issue on the Slate repository.
            </p>
          </div>
          <a
            href={ISSUES_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost inline-flex w-fit items-center gap-1.5 text-xs"
          >
            Open an issue
            <ExternalLink className="h-3 w-3 opacity-60" />
          </a>
        </div>
      </div>

      {/* Interactive message composer */}
      <Section title="Send a message" icon={<Send className="h-4 w-4 text-accent" />}>
        <p className="text-xs text-muted">
          Draft your message below to open it pre-filled in your email app, or copy it to the
          clipboard.
        </p>

        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {(['Feedback', 'Bug report', 'Calendar sync', 'Privacy request', 'Other'] as const).map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTopic(item)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    topic === item
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border/70 bg-bg/50 text-muted hover:text-text'
                  }`}
                >
                  {item}
                </button>
              )
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary of your message"
              className="input-field text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Message</label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share feedback, steps to reproduce an issue, or your question..."
              className="input-field resize-y text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={mailtoHref}
              className="btn-primary inline-flex items-center gap-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Send via email
            </a>
            <button
              type="button"
              onClick={() =>
                copyText(
                  `To: ${CONTACT_EMAIL}\nSubject: ${composedSubject}\n\n${body.trim()}`,
                  'msg'
                )
              }
              className="btn-ghost inline-flex items-center gap-1.5 text-xs"
            >
              {copiedMsg ? (
                <>
                  <Check className="h-3.5 w-3.5 text-success" /> Message copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy draft
                </>
              )}
            </button>
          </div>
        </div>
      </Section>

      <Section title="Built with">
        <p>
          Slate is built with React 19, TypeScript, Tailwind CSS, Motion, Recharts, Paper Shaders,
          Supabase, and Tauri v2 for native desktop packaging.
        </p>
      </Section>
    </>
  );
}

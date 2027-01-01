import { SUPPORT_EMAIL, TERMS_VERSION } from '@/config/app.config';

/**
 * Terms, Privacy Policy and Refund Policy (FR-103).
 *
 * WARNING: nobody with a law degree wrote this. A LAWYER MUST CHECK IT before real users pay.
 * After the check, set LEGAL_REVIEW, and the note on the pages goes away.
 *
 * The texts must say what the product really does. When the product changes, change them too. After
 * an important change, give TERMS_VERSION a new date in app.config.ts AND in the backend
 * (TERMS_VERSION), in the same release. Then users are asked to accept the new version.
 */
export const LEGAL_REVIEW: { checkedOn: string; checkedBy: string } | null = null;

export interface LegalSection {
  title: string;
  /** A string is a paragraph. A list is shown as bullet points. */
  content: (string | string[])[];
}

export interface LegalDocument {
  title: string;
  intro: string;
  version: string;
  sections: LegalSection[];
}

export const TERMS: LegalDocument = {
  title: 'Terms of Service',
  version: TERMS_VERSION,
  intro:
    'These are the rules for using WorkSim. When you create an account, you accept them. If you do not agree, please do not use WorkSim.',
  sections: [
    {
      title: 'What WorkSim is',
      content: [
        'WorkSim is a place to practice the work of a software developer. You get tickets, an AI mentor, a repository in your own GitHub account, and feedback and scores from AI.',
        'WorkSim is not a job, an internship, a school or a hiring service. We do not promise that you will find work.',
      ],
    },
    {
      title: 'Your account',
      content: [
        [
          'Give us your real email address. You must verify it before you can get a ticket, pay, or claim a certificate.',
          'You must be 18 or older.',
          'Keep your password safe. Tell us if you think that another person uses your account.',
          'One person, one account. Do not share it or sell it.',
        ],
      ],
    },
    {
      title: 'Free tickets, the pass, and payment',
      content: [
        [
          'Your first 3 tickets are free. After that you need a pass.',
          'The billing page shows the price and the number of days before you pay.',
          'You pay by a transfer from CBE, Telebirr or another Ethiopian bank or wallet that the billing page shows, and then you send us the transaction reference. We check it with Verify.ET, or a person from our team checks it.',
          'Your pass starts when the payment is confirmed. If you renew early, the new days are added at the end.',
          'A pass never renews by itself, and we never take money from your account. When it ends, it ends.',
          'When your pass ends, your tickets, your history and your certificate stay. You cannot start a new ticket until you have a pass.',
          'After 3 finished tickets in one day, you get the next one on the following day.',
        ],
        'The Refund Policy says what happens when something goes wrong with a payment. It is a part of these Terms.',
      ],
    },
    {
      title: 'GitHub',
      content: [
        [
          'You connect your own GitHub account. GitHub shows you the permissions before you say yes.',
          'We use them to create your starter repository, to create ticket branches, and to read your pull requests, commits and test results in that repository.',
          'The permissions that GitHub gives us are wider than what we use. We only work in repositories that WorkSim created for you.',
          'The repository belongs to you. You can disconnect GitHub at any time. Your old work on WorkSim stays, but you cannot start new tickets until you connect again.',
        ],
      ],
    },
    {
      title: 'AI feedback and scores',
      content: [
        [
          'AI writes parts of the tickets, the answers of the mentor, the feedback and the scores.',
          'AI can be wrong. Use the feedback to learn. Do not use it as the only reason for an important decision.',
          'The first review of a ticket gives feedback only. The second review gives the final score.',
        ],
      ],
    },
    {
      title: 'The certificate',
      content: [
        [
          'It records the practice work that you completed on WorkSim, scored by AI. It is not a degree or a professional qualification, and no employer has verified it.',
          'You choose the name on it once. You cannot change it later.',
          'Anybody with the link can see it.',
          'We can revoke it if the work was not yours or if somebody cheated. The public page then says that it is revoked.',
        ],
      ],
    },
    {
      title: 'What you must not do',
      content: [
        [
          'Send work that is not yours, or try to trick the AI reviewer.',
          'Attack the service, look for ways around its limits, or open data of other people.',
          'Put passwords, secret keys or personal data of other people into your code or your messages.',
          'Use a payment reference that is not yours.',
          'Use WorkSim for anything illegal or to hurt somebody.',
        ],
        'If you break these rules, we can disable your account.',
      ],
    },
    {
      title: 'Who owns what',
      content: [
        'Your code is yours. You allow us to read it and to send it to our AI providers, so that we can give you feedback.',
        'WorkSim, its tickets, its design and its name belong to us. You can show your finished work in your portfolio.',
      ],
    },
    {
      title: 'If something does not work',
      content: [
        'We try to keep WorkSim running, but we cannot promise that it always works or never has a mistake. We use services of other companies, and they can fail too.',
        'As far as the law allows, we are not responsible for indirect damage, such as a lost job chance. The most that we pay is the amount that you paid us in the last 3 months. This does not take away any right that the law gives you.',
      ],
    },
    {
      title: 'Changes and the end',
      content: [
        'We can change these Terms. After an important change, WorkSim asks you to accept the new version.',
        `You can stop using WorkSim at any time. To delete your account, email ${SUPPORT_EMAIL}.`,
        'The law of Ethiopia applies to these Terms, and the courts of Addis Ababa decide if we cannot agree.',
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Privacy Policy',
  version: TERMS_VERSION,
  intro:
    'This page says which data we have about you, why, who else gets it, and what you can do. We do not sell your data and we show no advertising.',
  sections: [
    {
      title: 'What we save',
      content: [
        [
          'Your account: name, email, if the email is verified, and which version of the Terms you accepted. We save your password only as a hash, so nobody can read it.',
          'If you sign in with Google or GitHub: your name, your email and your account ID there.',
          'GitHub: your username, an access key that we save encrypted, and the name of the repository that we created for you.',
          'Your work: tickets, code changes, pull request text, commit messages, test results, feedback and scores.',
          'Your messages: the chat with the AI mentor, and what you send with the feedback button or the contact form.',
          'Payments: amount, method, status, dates, the transaction reference that you typed, and the name of the payer when the checking service gives it to us. We never see your bank password or PIN.',
          'Your certificate: the name that you chose, dates, scores and task titles.',
          'Technical records: which emails we sent, how often AI was used, and what our admins did. Our servers also write logs to find problems and to stop attacks.',
        ],
      ],
    },
    {
      title: 'Your code and chat go to AI companies',
      content: [
        [
          'Google Gemini gets the ticket and your messages to the mentor. It helps to write tickets and answers for the mentor.',
          'Groq gets the ticket, your code changes, your test results, your pull request text, your commit messages and your mentor chat. It writes the feedback and the scores.',
        ],
        'Please never write passwords, secret keys or personal data of other people into your code or your messages.',
      ],
    },
    {
      title: 'Who else gets data',
      content: [
        [
          'GitHub: we create and read your practice repository there.',
          'Verify.ET: gets the transaction reference that you typed and our own account or phone number, to check the payment.',
          'Our email provider, Mailjet or Resend depending on which one is switched on: gets your email address and the text of the email, to send you emails.',
          'Voxide: runs the assistant button on our pages. It gets what you say or type to the assistant, and the data that it needs for the answer, such as your current ticket or your pass.',
          'Our hosting and database companies: they run the servers where the data is.',
          'An error monitoring service, when it is switched on: it gets technical details about errors.',
          'Courts or the police, when the law says that we must.',
        ],
        'Many of these companies are outside Ethiopia, so your data can leave the country.',
      ],
    },
    {
      title: 'What other people can see',
      content: [
        'Your profile, scores and chat are private. Only you and our admins can see them.',
        'If you claim a certificate, everybody with the link can see the name on it, the date, the scores, the task titles and if it is valid. It never shows your email or your repository.',
      ],
    },
    {
      title: 'Cookies and browser storage',
      content: [
        'We use two cookies. They keep you signed in, and code on the page cannot read them. We also save in your browser if you like light or dark mode.',
        'The Voxide assistant saves a random visitor ID and its own settings in your browser, also when you have no account. We use no advertising cookies.',
      ],
    },
    {
      title: 'How long we keep it',
      content: [
        [
          'Your account, your work and your messages: as long as you have an account.',
          'Payment checks: 12 months. Payments and passes: longer, for our books.',
          'The list of emails that we sent: 90 days.',
          'The records of AI use: 180 days.',
          'Old sign-in keys: until 7 days after they end.',
          'What our admins did: we do not delete it.',
        ],
      ],
    },
    {
      title: 'What you can do',
      content: [
        [
          'Change your name and your password in Settings, and log out everywhere.',
          'Disconnect GitHub on the GitHub page. You can also remove WorkSim in your GitHub settings.',
          `Ask us for a copy of your data, or ask us to correct or delete it: ${SUPPORT_EMAIL}. We answer within 30 days. There is no delete button yet, so a person does it.`,
        ],
        'Some data must stay after that, such as payments.',
      ],
    },
    {
      title: 'Children',
      content: ['WorkSim is for people who are 18 or older. If you know about a younger user, please tell us.'],
    },
    {
      title: 'Changes',
      content: [
        `We can change this page. After an important change, WorkSim asks you to accept the new version. Questions: ${SUPPORT_EMAIL}.`,
      ],
    },
  ],
};

export const REFUNDS: LegalDocument = {
  title: 'Refund Policy',
  version: TERMS_VERSION,
  intro:
    'The first tickets are free, so you can try WorkSim before you pay. This page says what we do when something goes wrong with a payment.',
  sections: [
    {
      title: 'When we help you',
      content: [
        [
          'You paid two times by mistake.',
          'You sent more than the price.',
          'You paid, but your pass did not start, and we cannot fix it.',
          'We rejected a payment that was correct.',
        ],
        'We look at each case. We then start your pass, add the days, or send the money back.',
      ],
    },
    {
      title: 'When we do not give money back',
      content: [
        [
          'You did not use your pass, or you used only some of the days.',
          'You do not agree with a score.',
          'We disabled your account because you broke the Terms.',
        ],
        'You never have to cancel. A pass ends by itself, and we never take money again.',
      ],
    },
    {
      title: 'How to ask',
      content: [
        `Email ${SUPPORT_EMAIL} from the address of your WorkSim account. Write the transaction reference, the date, the amount, and what went wrong.`,
        'A person reads your message. Refunds are sent by hand to the account that paid. There is no refund button in the app.',
        'If a payment says "Under review", please wait and do not pay again. We email you when it is decided.',
      ],
    },
    {
      title: 'Your rights',
      content: ['This page does not take away any right that the law gives you.'],
    },
  ],
};

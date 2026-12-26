// The interview day guide. Every fact is from the USCIS pages in SOURCES, read on 2026-12-25; the
// wording is ours, because it has to fit in a line and be translated. Check the pages again when
// this changes. Pure data.

export const SOURCES = {
  checklist: {
    page: "Thinking About Applying for Naturalization? (G-1151)",
    url: "https://www.uscis.gov/sites/default/files/document/guides/G-1151.pdf",
  },
  steps: {
    page: "10 Steps to Naturalization",
    url: "https://www.uscis.gov/citizenship/learn-about-citizenship/10-steps-to-naturalization",
  },
  test: {
    page: "The Naturalization Interview and Test",
    url: "https://www.uscis.gov/citizenship/learn-about-citizenship/the-naturalization-interview-and-test",
  },
  faq: {
    page: "Commonly Asked Questions About the Naturalization Process",
    url: "https://www.uscis.gov/citizenship/learn-about-citizenship/commonly-asked-questions-about-the-naturalization-process",
  },
  exceptions: {
    page: "Exceptions and Accommodations",
    url: "https://www.uscis.gov/citizenship/exceptions-and-accommodations",
  },
  ceremony: {
    page: "Naturalization Ceremonies",
    url: "https://www.uscis.gov/citizenship/learn-about-citizenship/naturalization-ceremonies",
  },
  form: { page: "Form N-400 and its instructions", url: "https://www.uscis.gov/n-400" },
  video: {
    page: "Guide to the USCIS Naturalization Interview and Test Video",
    url: "https://www.uscis.gov/sites/default/files/document/guides/Teacher_Guide_Natz_Test_Video.pdf",
  },
  interview: {
    page: "Policy Manual, Volume 12, Part B, Chapter 3",
    url: "https://www.uscis.gov/policy-manual/volume-12-part-b-chapter-3",
  },
  results: {
    page: "Policy Manual, Volume 12, Part B, Chapter 4",
    url: "https://www.uscis.gov/policy-manual/volume-12-part-b-chapter-4",
  },
} as const;

export type SourceId = keyof typeof SOURCES;

export type BringItem = { id: string; name: string; detail?: string; source: SourceId };

/** For everybody. */
export const BRING: readonly BringItem[] = [
  { id: "notice", name: "Your appointment notice", detail: "The letter with the date, time and place of your interview.", source: "steps" },
  { id: "green-card", name: "Your Permanent Resident Card (Green Card)", source: "checklist" },
  { id: "state-id", name: "A state-issued ID", detail: "For example your driver’s license.", source: "checklist" },
  {
    id: "passports",
    name: "All your passports, valid and expired",
    detail: "Also any travel documents USCIS gave you. Bring them even if you never left the United States.",
    source: "checklist",
  },
  {
    id: "taxes",
    name: "Certified tax returns or IRS tax transcripts",
    detail: "For the last 5 years, or 3 years if you are married to a US citizen.",
    source: "checklist",
  },
];

/** Only if it applies. */
export const BRING_IF: readonly (BringItem & { when: string })[] = [
  {
    id: "marriage",
    when: "You are or were married",
    name: "Marriage certificate, divorce or annulment decree, or death certificate",
    detail: "Bring the originals and a copy. If your husband or wife was married before, also the papers that show how that marriage ended.",
    source: "checklist",
  },
  {
    id: "name",
    when: "Your name has changed",
    name: "The paper that changed it",
    detail: "The original marriage certificate, divorce decree or court order. Tell the officer about the change.",
    source: "faq",
  },
  {
    id: "arrest",
    when: "You were ever arrested, detained or cited",
    name: "Original or court-certified papers that show how each case ended",
    detail: "Also for cases that were expunged, and proof that you completed probation. Uncertified photocopies are not accepted.",
    source: "checklist",
  },
  {
    id: "selective",
    when: "You are a man from 18 to 30 years old",
    name: "Proof that you registered with the Selective Service",
    detail: "If you had to register and didn’t: a written statement that explains why, and a letter from the Selective Service System.",
    source: "checklist",
  },
  {
    id: "interpreter",
    when: "You take the civics test in your own language",
    name: "An interpreter",
    detail: "Someone who is fluent in English and in your language. This is only for people who don’t have to take the English test.",
    source: "exceptions",
  },
];

export type GuideStep = {
  title: string;
  text: string;
  /** What the officer says in the USCIS interview video. Stays in English. */
  says?: string;
  source: SourceId;
};

export const IN_THE_ROOM: readonly GuideStep[] = [
  {
    title: "You promise to tell the truth",
    text: "The officer takes you to an office. Stay standing, raise your right hand and answer “I do”. Then you sit down.",
    says: "Do you swear or affirm that the statements you will give today will be the truth, the whole truth, and nothing but the truth?",
    source: "video",
  },
  {
    title: "The officer looks at your papers",
    text: "Have your Green Card, your passports and your state ID in your hand.",
    says: "I need to see your lawful permanent resident card, all of your passports, and state-issued identification, please.",
    source: "video",
  },
  {
    title: "Questions about your Form N-400",
    text: "The officer goes through your answers on the form and asks about them. This is also your English speaking test. If an answer has changed since you sent the form, say so: the officer corrects the form during the interview.",
    source: "interview",
  },
  {
    title: "If you don’t understand",
    text: "Ask the officer to repeat the question or say it another way. USCIS says you may.",
    source: "faq",
  },
  {
    title: "Reading and writing",
    text: "You read one of three sentences out loud and write one of three sentences the officer says. One right is enough for each.",
    source: "test",
  },
  {
    title: "Civics",
    text: "The officer asks out loud and you answer out loud. 2025 test: up to 20 questions, 12 right to pass. 2008 test: up to 10 questions, 6 right to pass. If you are 65 or older and have had your Green Card for at least 20 years, you study a shorter list of 20 questions.",
    source: "test",
  },
  {
    title: "Your lawyer can be there",
    text: "You may bring a lawyer or accredited representative. They have to send USCIS Form G-28.",
    source: "interview",
  },
];

export const AFTER: readonly GuideStep[] = [
  {
    title: "You get a paper with your result",
    text: "The officer gives it to you at the end, whatever the result is. USCIS has 120 days from the interview to decide.",
    source: "results",
  },
  {
    title: "Granted, continued or denied",
    text: "Granted means approved. Continued means USCIS needs more papers from you, or you didn’t pass a part of the test. Denied comes with a written notice, and you can ask for a hearing with an officer.",
    source: "steps",
  },
  {
    title: "If USCIS asks for more papers",
    text: "You usually have 30 days to answer. The letter tells you what to send and by when.",
    source: "results",
  },
  {
    title: "If you don’t pass a part of the test",
    text: "You get one more try, only on the part you failed, between 60 and 90 days after the interview.",
    source: "test",
  },
  {
    title: "The oath makes you a citizen",
    text: "It can be on the same day. If not, USCIS sends you Form N-445 with the date and place. Answer the questions on it and give back your Green Card when you check in. You are not a US citizen until you take the Oath of Allegiance.",
    source: "ceremony",
  },
  {
    title: "Check your certificate before you leave",
    text: "Read your Certificate of Naturalization and tell USCIS about any mistake while you are still there.",
    source: "ceremony",
  },
  {
    title: "Then: passport, voting, Social Security",
    text: "Apply for a US passport, register to vote, and wait at least ten days after the ceremony before you update your Social Security record.",
    source: "ceremony",
  },
];

export const TROUBLE: readonly GuideStep[] = [
  {
    title: "You can’t come on that day",
    text: "Tell USCIS your reason, at the latest 30 days after the interview date. It has to be a good one. If you miss your first interview without that, they can close your case. You then have one year to ask them in writing to open it again, without a new fee, and the day you ask counts as your new filing date. If you miss a second interview, your application can be denied.",
    source: "results",
  },
  {
    title: "You can’t come to the oath ceremony",
    text: "Send Form N-445 back to your local USCIS office, with a letter that says why and asks for a new date. If you miss the ceremony more than once, your application can be denied.",
    source: "ceremony",
  },
  {
    title: "You need help because of a disability",
    text: "Ask as soon as you get your appointment notice, at uscis.gov/accommodations or through the USCIS Contact Center.",
    source: "exceptions",
  },
  {
    title: "Your Green Card has expired",
    text: "Bring it together with the receipt notice for your Form N-400, which extends the card for 24 months. If you lost the card, ask USCIS how to replace it with Form I-90.",
    source: "faq",
  },
];

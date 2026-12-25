// Words from Form N-400, the interview and the Oath of Allegiance. Every meaning and every
// example is copied from USCIS: its interview vocabulary self-test, its N-400 topic exercises,
// its glossary, and the explanations in brackets on Form N-400 itself (edition 01/30/26).
// Never write a meaning. Pure data: safe to import anywhere.

export const WORD_SOURCES = [
  {
    title: "Vocabulary for the Naturalization Interview: Self-Test 2",
    url: "https://www.uscis.gov/sites/default/files/document/guides/Teacher_Guide_Vocabulary_Self-Test2.pdf",
  },
  {
    title: "N-400 Topic Exercises: The Oath of Allegiance",
    url: "https://www.uscis.gov/sites/default/files/document/n-400-topic-exercises/The-Oath-Of-Allegiance.pdf",
  },
  { title: "Form N-400, Application for Naturalization", url: "https://www.uscis.gov/n-400" },
  { title: "USCIS Glossary", url: "https://www.uscis.gov/tools/glossary" },
] as const;

export type WordCard = {
  word: string;
  meaning: string;
  /** Where the word is used: a question, or a line of the oath. */
  example: string;
};
export type WordDeck = { id: "about-you" | "have-you-ever" | "oath"; name: string; cards: readonly WordCard[] };

const cards = (rows: [word: string, meaning: string, example: string][]): WordCard[] =>
  rows.map(([word, meaning, example]) => ({ word, meaning, example }));

export const WORD_DECKS: readonly WordDeck[] = [
  {
    id: "about-you",
    name: "About you",
    cards: cards([
      ["spouse", "husband or wife", "Did your spouse go with you outside the United States last summer?"],
      ["marital status", "whether you are single, married, divorced, or widowed", "What is your marital status?"],
      ["date of birth", "month, day, and year that a person was born", "What is your date of birth?"],
      ["current home address", "where you live now", "What is your current home address?"],
      ["resident", "someone who lives in…", "I am a resident of Texas."],
      ["prior", "before, previous", "Where did you live prior to that?"],
      ["dependent", "someone who depends on you for food, clothes, money, etc.", "Do you have any dependents?"],
      [
        "alimony",
        "court-ordered financial support after divorce or separation",
        "Have you EVER failed to support your dependents (pay child support) or to pay alimony?",
      ],
      [
        "disability",
        "a physical or mental condition that limits one or more major life activities",
        "Barbara’s disability made walking difficult for her.",
      ],
      [
        "naturalization",
        "How a person not born in the United States voluntarily becomes a U.S. citizen.",
        "Form N-400, Application for Naturalization",
      ],
      ["pending", "has not been…yet", "The decision on your loan application is pending."],
      ["request", "ask for something formally or politely", "John requested information about the citizenship test."],
    ]),
  },
  {
    id: "have-you-ever",
    name: "Have you ever…",
    cards: cards([
      ["have you ever", "in your lifetime, have you…", "Have you ever visited New York?"],
      ["verify", "prove something is true", "Can you verify that address?"],
      ["register", "officially sign up or put your name on a list", "Did you register for Selective Service?"],
      ["federal", "U.S. government or central government", "Is that a federal government building?"],
      ["failed to", "did not (do something)", "Have you ever failed to send in your federal income tax form?"],
      ["habitual", "often, frequent, or doing something from habit", "Michael is habitually late for work at the bank."],
      ["exempt", "have special permission to not do something", "Donna was exempt from the final exam."],
      [
        "member",
        "someone who belongs to…",
        "Have you ever been a member of any organization, association, or club?",
      ],
      [
        "advocate",
        "publicly support an idea or person",
        "Mary advocated to change the working conditions at her job.",
      ],
      [
        "assisted",
        "helped",
        "Have you EVER served in, been a member of, assisted (helped), or participated in any military or police unit?",
      ],
      [
        "engaged",
        "participated",
        "Engaged (participated) in kidnapping, assassination, or hijacking or sabotage of an airplane, ship, vehicle, or other mode of transportation?",
      ],
      [
        "attempted",
        "tried",
        "Threatened, attempted (tried), conspired (planned with others), prepared, planned, advocated for, or incited (encouraged) others to commit any of the acts",
      ],
      [
        "conspired",
        "planned with others",
        "Threatened, attempted (tried), conspired (planned with others), prepared, planned, advocated for, or incited (encouraged) others to commit any of the acts",
      ],
      [
        "incited",
        "encouraged",
        "Threatened, attempted (tried), conspired (planned with others), prepared, planned, advocated for, or incited (encouraged) others to commit any of the acts",
      ],
      [
        "armed group",
        "a group that carries weapons",
        "Have you EVER served in, been a member of, assisted (helped), or participated in any armed group (a group that carries weapons)?",
      ],
      [
        "paramilitary unit",
        "a group of people who act like a military group but are not part of the official military",
        "Have you EVER received any weapons training, paramilitary training, or other military-type training?",
      ],
      [
        "detained",
        "forced to stay",
        "Have you EVER worked, volunteered, or otherwise served in a place where people were detained (forced to stay)?",
      ],
      [
        "prison camp",
        "a camp where prisoners of war or political prisoners are kept",
        "for example, a prison, jail, prison camp (a camp where prisoners of war or political prisoners are kept), detention facility, or labor camp",
      ],
      [
        "recruited",
        "asked",
        "Have you EVER recruited (asked), enlisted (signed up), conscripted (required to join), or used any person under 15 years of age to serve in or help an armed group?",
      ],
      [
        "enlisted",
        "signed up",
        "Have you EVER recruited (asked), enlisted (signed up), conscripted (required to join), or used any person under 15 years of age to serve in or help an armed group?",
      ],
      [
        "conscripted",
        "required to join",
        "Have you EVER recruited (asked), enlisted (signed up), conscripted (required to join), or used any person under 15 years of age to serve in or help an armed group?",
      ],
      [
        "draft",
        "when you have to serve in the armed forces by law",
        "Have you EVER left the United States to avoid being drafted in the U.S. armed forces?",
      ],
      [
        "removal",
        "The expulsion of an alien from the United States.",
        "Have you EVER been placed in removal, rescission, or deportation proceedings?",
      ],
    ]),
  },
  {
    id: "oath",
    name: "The Oath of Allegiance",
    cards: cards([
      ["swear", "make a serious promise", "Do you swear to tell the truth, the whole truth, and nothing but the truth?"],
      [
        "Oath of Allegiance",
        "several important promises of loyalty to the United States",
        "Do you understand the full Oath of Allegiance to the United States?",
      ],
      [
        "loyalty",
        "showing consistent support to something or someone",
        "I promise that my loyalty is to the United States only.",
      ],
      [
        "declare absolutely and entirely",
        "promise or announce something you believe completely",
        "I hereby declare, on oath, that I absolutely and entirely renounce and abjure all allegiance and fidelity",
      ],
      [
        "renounce and abjure",
        "give something up or let go",
        "I absolutely and entirely renounce and abjure all allegiance and fidelity to any foreign prince, potentate, state, or sovereignty",
      ],
      ["fidelity", "loyalty", "all allegiance and fidelity to any foreign prince, potentate, state, or sovereignty"],
      ["heretofore", "before now", "of whom or which I have heretofore been a subject or citizen"],
      [
        "subject or citizen",
        "person who is controlled by a king or belongs to a country",
        "of whom or which I have heretofore been a subject or citizen",
      ],
      [
        "support",
        "hold up as important",
        "I will support and defend the Constitution and laws of the United States of America",
      ],
      [
        "defend",
        "protect, fight for",
        "I will support and defend the Constitution and laws of the United States of America",
      ],
      ["enemies", "people who hurt or threaten you", "against all enemies, foreign and domestic"],
      ["foreign", "of another country or nationality", "against all enemies, foreign and domestic"],
      ["domestic", "of your own country", "against all enemies, foreign and domestic"],
      [
        "true faith and allegiance",
        "complete belief and loyalty",
        "I will bear true faith and allegiance to the same",
      ],
      [
        "bear arms",
        "carry a gun or weapon",
        "I will bear arms on behalf of the United States when required by the law",
      ],
      [
        "on behalf of the United States",
        "do it for the United States",
        "I will bear arms on behalf of the United States when required by the law",
      ],
      [
        "required by the law",
        "the law says you must do something",
        "I will bear arms on behalf of the United States when required by the law",
      ],
      [
        "noncombatant service",
        "do something that does not include fighting in a war",
        "I will perform noncombatant service in the Armed Forces of the United States when required by the law",
      ],
      [
        "armed forces",
        "military",
        "I will perform noncombatant service in the Armed Forces of the United States when required by the law",
      ],
      [
        "national importance",
        "something that the country needs",
        "I will perform work of national importance under civilian direction when required by the law",
      ],
      [
        "under civilian direction",
        "the officials tell you to do something; not the military",
        "I will perform work of national importance under civilian direction when required by the law",
      ],
      ["obligation", "something you must do", "I take this obligation freely"],
      ["freely", "by yourself; without being pushed or required", "I take this obligation freely"],
      [
        "without any mental reservation",
        "no question in your mind; free to think something",
        "I take this obligation freely, without any mental reservation or purpose of evasion",
      ],
      [
        "without purpose of evasion",
        "without lying or avoiding",
        "I take this obligation freely, without any mental reservation or purpose of evasion",
      ],
      ["so help me God", "before God", "without any mental reservation or purpose of evasion; so help me God."],
    ]),
  },
];

export const WORD_COUNT = WORD_DECKS.reduce((n, deck) => n + deck.cards.length, 0);
export const isWord = (word: string): boolean => WORD_DECKS.some((deck) => deck.cards.some((c) => c.word === word));

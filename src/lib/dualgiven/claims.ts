/** How a reply to the student went: the mistake got past, it was only corrected, or it was taught. */
export type Result = "missed" | "told" | "taught";

export type Reply = { text: string; result: Result; title: string; note: string };

export type Claim = {
  topic: string;
  says: string;
  replies: [Reply, Reply, Reply];
  /** What is true, and where the FAA says so. */
  fact: string;
  source: string;
};

const TOLD = "Right fact, but you did the thinking.";
const TAUGHT = "That's teaching.";

/** What the student says on the landing page. One of the five is right. */
export const CLAIMS: Claim[] = [
  {
    topic: "Stalls",
    says: "So a wing only stalls when we fly too slowly. If I keep my speed up, I can't stall. Right?",
    replies: [
      {
        text: "Exactly. Watch your airspeed and you'll be fine.",
        result: "missed",
        title: "That one got past you.",
        note: "Now the student believes speed alone prevents a stall.",
      },
      {
        text: "No. It's the critical angle of attack. Memorize that.",
        result: "told",
        title: TOLD,
        note: "The student can repeat the words, but may not know what they mean.",
      },
      {
        text: "What happens to the angle of attack if you pull back hard at high speed?",
        result: "taught",
        title: TAUGHT,
        note: "The student has to work out why speed alone isn't enough.",
      },
    ],
    fact: "A wing stalls when it goes past its critical angle of attack. That can happen at any airspeed.",
    source: "Airplane Flying Handbook, chapter 5",
  },
  {
    topic: "Base to final",
    says: "I'm overshooting final. I'll keep the bank shallow and add some inside rudder to bring the nose around. That's safer, isn't it?",
    replies: [
      {
        text: "Where would the ball be? And what would the airplane do if it stalled like that?",
        result: "taught",
        title: TAUGHT,
        note: "The student finds the skid, and the danger in it, without being told.",
      },
      {
        text: "Good thinking. A shallow bank is always the safe choice.",
        result: "missed",
        title: "That one got past you.",
        note: "It sounds careful, which makes this mistake easy to miss.",
      },
      {
        text: "Don't do that. Keep the ball centered or go around.",
        result: "told",
        title: TOLD,
        note: "Good advice, but the student doesn't know what it protects them from.",
      },
    ],
    fact: "Extra inside rudder makes it a skidding turn. A stall from there can turn into a spin, too low to recover.",
    source: "Airplane Flying Handbook, chapter 5, cross-control stall",
  },
  {
    topic: "Best glide",
    says: "If we're heavier and the engine quits, we can still glide about as far. We just need a faster best glide speed. Is that right?",
    replies: [
      {
        text: "No. A heavier airplane comes down sooner, so we'd land shorter.",
        result: "missed",
        title: "The student was right.",
        note: "Not everything they say is a mistake. You corrected something true.",
      },
      {
        text: "Yes. Why does the speed change, but not the distance?",
        result: "taught",
        title: TAUGHT,
        note: "You agreed, and you're checking that it wasn't a lucky guess.",
      },
      {
        text: "Yes, correct. Next topic.",
        result: "told",
        title: "Right, but you moved on.",
        note: "You don't know yet whether the student understands it or guessed.",
      },
    ],
    fact: "In still air, weight changes the best glide speed, not the glide ratio.",
    source: "Airplane Flying Handbook, on glides",
  },
  {
    topic: "Carburetor ice",
    says: "It's 65 degrees out, so we can forget about carburetor ice. It has to be freezing for that.",
    replies: [
      {
        text: "Wrong. You can get carburetor ice well above freezing.",
        result: "told",
        title: TOLD,
        note: "The student still can't say why, so it won't stick.",
      },
      {
        text: "What happens to the air's temperature as it goes through the carburetor?",
        result: "taught",
        title: TAUGHT,
        note: "The student gets to the cooling, and then to the ice.",
      },
      {
        text: "Right, that's a winter problem.",
        result: "missed",
        title: "That one got past you.",
        note: "Now the student won't think of carburetor heat on a mild, humid day.",
      },
    ],
    fact: "The air cools sharply inside the carburetor, so ice can form on days well above freezing, above all in humid air.",
    source: "Pilot's Handbook of Aeronautical Knowledge, Aircraft Systems",
  },
  {
    topic: "Weather minimums",
    says: "We're in Class E at 3,500 feet, in daylight. As long as we have three miles and stay clear of clouds, we're legal.",
    replies: [
      {
        text: "Yes, three miles and clear of clouds is all you need.",
        result: "missed",
        title: "That one got past you.",
        note: "Half of it was right, which is why it's easy to nod along.",
      },
      {
        text: "No. 500 below, 1,000 above, 2,000 across.",
        result: "told",
        title: TOLD,
        note: "Three numbers without a reason are soon forgotten.",
      },
      {
        text: "Which airspace is that rule from? And why would we want more room from clouds here?",
        result: "taught",
        title: TAUGHT,
        note: "The student sorts out Class B from Class E, and the reason for the distances.",
      },
    ],
    fact: "Class E below 10,000 feet needs 3 miles, and 500 feet below, 1,000 above and 2,000 to the side of clouds.",
    source: "14 CFR 91.155",
  },
];

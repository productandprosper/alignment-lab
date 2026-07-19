/**
 * Interpretation copy (Society / F6 legal). Every sentence is our own writing,
 * in plain, warm language — none of any system's trademarked terms or
 * copyrighted text. This is the swappable "voice" of the blueprint.
 */

export interface CoreMeaning {
  /** A two-or-three-word essence. */
  essence: string;
  /** One or two plain sentences. */
  text: string;
}

export const CORE_MEANINGS: Record<number, CoreMeaning> = {
  1: {
    essence: "the initiator",
    text: "You are built to start things and stand on your own. Independence, drive, and the courage to go first are your natural setting — the trick is learning to lead without going it entirely alone.",
  },
  2: {
    essence: "the connector",
    text: "You read the room before anyone speaks. Sensitivity, partnership, and quiet diplomacy are your gifts — you do your best work alongside people, not above them.",
  },
  3: {
    essence: "the expresser",
    text: "You are here to communicate and to light things up. Creativity, humour, and expression come easily — your growth is in focusing the sparkle so it actually lands.",
  },
  4: {
    essence: "the builder",
    text: "You make things that last. Structure, discipline, and reliability are your foundation — your edge is staying open to change instead of over-fortifying the walls.",
  },
  5: {
    essence: "the explorer",
    text: "You need room to move. Freedom, curiosity, and adaptability drive you — the work is turning restlessness into a direction rather than just more motion.",
  },
  6: {
    essence: "the nurturer",
    text: "You hold people together. Care, responsibility, and a strong sense of harmony are your centre — the lesson is tending yourself as well as everyone you carry.",
  },
  7: {
    essence: "the seeker",
    text: "You trust understanding over noise. Depth, analysis, and a rich inner life are your home ground — your growth is letting people in, not just ideas.",
  },
  8: {
    essence: "the driver",
    text: "You think in scale and results. Ambition, capability, and material mastery are your strengths — the balance is measuring worth by more than the scoreboard.",
  },
  9: {
    essence: "the humanitarian",
    text: "You give, and you know how to let go. Compassion, idealism, and a wide-angle view of the world define you — your practice is finishing chapters cleanly and receiving as well as giving.",
  },
  11: {
    essence: "the intuitive (master number)",
    text: "You pick up what others miss. Inspiration, sensitivity, and vision run through you like a current — the calling is to trust the signal and ground it so it can be used.",
  },
  22: {
    essence: "the master builder (master number)",
    text: "You can turn a big vision into something concrete and real. Scale, structure, and staying power meet here — the work is believing the vision is yours to build.",
  },
  33: {
    essence: "the master teacher (master number)",
    text: "You raise care and service into a craft. Love, responsibility, and a teacher's patience define you — the practice is pouring out without pouring yourself empty.",
  },
};

export const FACET_FRAMING = {
  lifePath: {
    label: "Life Path",
    sub: "how you’re wired to move through life",
  },
  expression: {
    label: "Expression",
    sub: "the gifts you’re here to use",
  },
  soulUrge: {
    label: "Heart’s Desire",
    sub: "what your heart actually wants",
  },
} as const;

export type FacetKey = keyof typeof FACET_FRAMING;

/** Safe lookup so an unexpected number never crashes the render. */
export function meaningFor(n: number): CoreMeaning {
  return (
    CORE_MEANINGS[n] ?? {
      essence: "a number of your own",
      text: "This number sits outside the usual set — a signal worth sitting with on your own terms.",
    }
  );
}

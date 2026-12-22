export interface DailyQuote {
  text: string;
  author: string;
}

/**
 * Curated timeless quotes on focus, craft, calm, and daily discipline.
 * Pure TypeScript (zero DOM deps) so mobile shares the same daily rotation.
 */
export const DAILY_QUOTES: DailyQuote[] = [
  { text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { text: 'Simplicity is about subtracting the obvious and adding the meaningful.', author: 'John Maeda' },
  { text: 'Less, but better.', author: 'Dieter Rams' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Well begun is half done.', author: 'Aristotle' },
  { text: 'Focus is a matter of deciding what things you are not going to do.', author: 'John Carmack' },
  { text: 'We suffer more often in imagination than in reality.', author: 'Seneca' },
  { text: 'The impediment to action advances action. What stands in the way becomes the way.', author: 'Marcus Aurelius' },
  { text: 'First say to yourself what you would be; and then do what you have to do.', author: 'Epictetus' },
  { text: 'Nature does not hurry, yet everything is accomplished.', author: 'Lao Tzu' },
  { text: 'What you do every day matters more than what you do once in a while.', author: 'Gretchen Rubin' },
  { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Do fewer things. Do them better. Know why you are doing them.', author: 'Cal Newport' },
  { text: 'Patience and perseverance have a magical effect before which difficulties disappear.', author: 'John Quincy Adams' },
  { text: 'Clarity precedes mastery.', author: 'Robin Sharma' },
  { text: 'Nothing is particularly hard if you divide it into small jobs.', author: 'Henry Ford' },
  { text: 'The details are not the details. They make the design.', author: 'Charles Eames' },
  { text: 'Small daily improvements over time lead to stunning results.', author: 'Robin Sharma' },
  { text: 'Energy and persistence conquer all things.', author: 'Benjamin Franklin' },
  { text: 'He who has a why to live can bear almost any how.', author: 'Friedrich Nietzsche' },
  { text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu' },
  { text: 'Act as if what you do makes a difference. It does.', author: 'William James' },
  { text: 'In the midst of chaos, there is also opportunity.', author: 'Sun Tzu' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'Quiet minds cannot be perplexed or frightened.', author: 'Robert Louis Stevenson' },
  { text: 'Your mind is for having ideas, not holding them.', author: 'David Allen' },
  { text: 'You can do anything, but not everything.', author: 'David Allen' },
  { text: 'Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.', author: 'Antoine de Saint-Exupery' },
  { text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius' },
  { text: 'Make each day your masterpiece.', author: 'John Wooden' },
  { text: 'The best way out is always through.', author: 'Robert Frost' },
  { text: 'Waste no more time arguing about what a good person should be. Be one.', author: 'Marcus Aurelius' },
  { text: 'If you want to go fast, go alone. If you want to go far, go together.', author: 'African Proverb' },
  { text: 'Time is what we want most, but what we use worst.', author: 'William Penn' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },
  { text: 'Be tolerant with others and strict with yourself.', author: 'Marcus Aurelius' },
  { text: 'The obstacle is not in the way; the obstacle is the way.', author: 'Ryan Holiday' },
  { text: 'Don’t count the days, make the days count.', author: 'Muhammad Ali' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { text: 'What is done well is done soon enough.', author: 'Francis Bacon' },
  { text: 'One step at a time is good walking.', author: 'Chinese Proverb' },
  { text: 'To know what you prefer instead of humbly saying Amen to what the world tells you you ought to prefer, is to have kept your soul alive.', author: 'Robert Louis Stevenson' },
  { text: 'Work hard in silence; let success make the noise.', author: 'Frank Ocean' },
  { text: 'Slow is smooth, and smooth is fast.', author: 'Navy SEAL Maxim' },
  { text: 'Luck is what happens when preparation meets opportunity.', author: 'Seneca' },
];

/**
 * Deterministic daily hash so every logical day (`YYYY-MM-DD`) gets a fresh quote
 * automatically — offline-first and consistent across desktop, web, and mobile.
 */
function dateIndex(localDate: string): number {
  let hash = 2166136261;
  for (let i = 0; i < localDate.length; i++) {
    hash ^= localDate.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % DAILY_QUOTES.length;
}

export function getDailyQuote(localDate: string, offset = 0): DailyQuote {
  const base = dateIndex(localDate);
  const idx = ((base + offset) % DAILY_QUOTES.length + DAILY_QUOTES.length) % DAILY_QUOTES.length;
  return DAILY_QUOTES[idx];
}

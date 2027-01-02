export interface Testimonial {
  quote: string;
  name: string;
  role: string;
}

/**
 * MOCK DATA. These people and quotes are not real. They hold the place in the design until we
 * have real quotes with written permission (FR-99, Doc 16 §16.3). The page says that they are
 * examples. Set TESTIMONIALS_ARE_EXAMPLES to false only when every quote is real.
 */
export const TESTIMONIALS_ARE_EXAMPLES = true;

export const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      'Tickets with real acceptance criteria taught me to ask better questions before I start coding.',
    name: 'Mahlet Tesfaye',
    role: 'Frontend practitioner',
  },
  {
    quote:
      'Opening pull requests every week made the review loop feel normal instead of intimidating.',
    name: 'Abel Girma',
    role: 'Full-stack learner',
  },
  {
    quote:
      'The mentor hints nudged me without spoiling the solution. That is how I want to learn.',
    name: 'Selamawit Bekele',
    role: 'Backend practitioner',
  },
];

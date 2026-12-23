// How a card result maps to FSRS (spec §8.1 review adapter): the user's own grade.
export type Rating = 1 | 2 | 3 | 4;
export const cardRating = (grade: Rating): Rating => grade;

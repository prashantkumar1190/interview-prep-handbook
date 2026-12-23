// Quizzes are auto-graded (spec §6): correct → Good, wrong → Again.
export const quizRating = (correct: boolean): 1 | 3 => (correct ? 3 : 1);

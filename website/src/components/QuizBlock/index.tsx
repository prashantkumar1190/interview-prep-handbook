import React from 'react';
import QuizQuestion, {type QuizQuestionProps} from '../QuizQuestion';

/** A ```quiz block on a handbook page; remark-cards passes it as a JSON string (.md can't hold expressions). */
export default function QuizBlock({data}: {data: string}) {
  return <QuizQuestion {...(JSON.parse(data) as QuizQuestionProps)} />;
}

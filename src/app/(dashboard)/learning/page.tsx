import { listLessons } from "./actions";
import { LearningClient } from "./learning-client";

export default async function LearningPage() {
  const lessons = await listLessons();
  return <LearningClient initialLessons={lessons} />;
}

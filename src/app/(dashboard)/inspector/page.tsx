import { listSessions, getQualityScores } from "./actions";
import { InspectorClient } from "./inspector-client";

export default async function InspectorPage() {
  const [sessions, qualityScores] = await Promise.all([listSessions(), getQualityScores()]);

  return <InspectorClient initialSessions={sessions} qualityScores={qualityScores} />;
}

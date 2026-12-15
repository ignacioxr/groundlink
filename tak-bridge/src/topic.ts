export const SUBSCRIPTIONS = {
  telemetry: "vehicles/+/telemetry",
  status: "vehicles/+/status",
} as const;

export const TOPIC_KINDS = ["telemetry", "status"] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

const VEHICLE_TOPIC = /^vehicles\/([^/]+)\/([^/]+)$/;

function isTopicKind(value: string): value is TopicKind {
  return (TOPIC_KINDS as readonly string[]).includes(value);
}

export function parseTopic(topic: string): { vehicleId: string; kind: TopicKind } | null {
  const match = VEHICLE_TOPIC.exec(topic);

  if (!match) return null;

  const [, vehicleId, kind] = match;
  
  if (!vehicleId || !kind || !isTopicKind(kind)) return null;

  return { vehicleId, kind };
}
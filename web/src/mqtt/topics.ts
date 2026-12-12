export const topics = {
  commands: (id: string) => `vehicles/${id}/commands`,
} as const;

export const SUBSCRIPTIONS = [
  "vehicles/+/telemetry",
  "vehicles/+/status",
  "vehicles/+/commands/ack",
];

export const TOPIC_KINDS = ["telemetry", "status", "commands/ack"] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

const isTopicKind = (value: string): value is TopicKind =>
  (TOPIC_KINDS as readonly string[]).includes(value);

export function parseTopic(topic: string): { vehicleId: string; kind: TopicKind } | undefined {
  const [root, vehicleId, ...rest] = topic.split("/");
  const kind = rest.join("/");

  if (root !== "vehicles" || !vehicleId || !isTopicKind(kind)) return undefined;

  return { vehicleId, kind };
}
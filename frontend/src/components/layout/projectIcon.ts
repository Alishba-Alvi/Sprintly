import { Brain, ChartBar, DeviceMobile, Flask, FolderSimple, GameController, Gift, Globe, GraduationCap, Heartbeat, Kanban, PaintBrush, Plant, Storefront, Wallet } from '@phosphor-icons/react';

// The icon comes from the project's name, so it says what the project is about.
const RULES = [
  [/test|\bqa\b|demo|experiment/, Flask],
  [/sprint|task|track|agile|board/, Kanban],
  [/shop|store|market|commerce|cart/, Storefront],
  [/farm|plant|crop|garden|agri/, Plant],
  [/\bai\b|\bml\b|brain|smart|\bbot\b/, Brain],
  [/data|analy|report|dashboard/, ChartBar],
  [/mobile|android|\bios\b|flutter|\bapp\b/, DeviceMobile],
  [/web|site|portfolio|landing/, Globe],
  [/school|course|study|learn|exam|\buni/, GraduationCap],
  [/design|\bui\b|\bux\b|brand|\bart\b/, PaintBrush],
  [/health|fitness|medic|clinic/, Heartbeat],
  [/bank|finance|budget|money|payment/, Wallet],
  [/game|\bplay/, GameController],
  [/birthday|party|event|wedding|gift/, Gift],
] as const;

export function projectIcon(name: string) {
  const lower = name.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(lower))?.[1] ?? FolderSimple;
}

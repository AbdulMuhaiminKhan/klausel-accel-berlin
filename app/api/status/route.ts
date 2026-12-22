import { liveChecksOff } from "@/lib/limits";

export const dynamic = "force-dynamic"; // the switch is read on each request, not at build time

export const GET = () => Response.json({ off: liveChecksOff() });

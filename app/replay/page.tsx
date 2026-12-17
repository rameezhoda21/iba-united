// Standalone showcase. Swap this import for a JSON feed of the same shape.
import sample from "./sample.json";
import type { Feed } from "./model";
import { MatchRoom } from "./results";
export default function Page() {
  return <MatchRoom feed={sample as Feed} />;
}

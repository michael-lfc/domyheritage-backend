import { useState } from "react";
import { Lock, Unlock } from "lucide-react";

import Card from "../../../components/Card";
import Button from "../../../components/Button";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";

export default function DoorLockCard() {
  const [locked, setLocked] = useState(true);

  return (
    <Card className="relative flex h-full flex-col justify-between overflow-hidden rounded-[20px] bg-primary p-6 text-on-primary shadow-lg">
      <div>
        <div className="mb-8 flex items-start justify-between">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container/30">
            {locked ? (
              <Lock className="h-7 w-7" />
            ) : (
              <Unlock className="h-7 w-7" />
            )}
          </div>

          <span className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary">
            {locked ? "Secured" : "Unlocked"}
          </span>
        </div>

        <Heading className="mb-2 text-2xl font-bold text-on-primary">
          Main Gate
        </Heading>

        <Text className="text-on-primary/70">
          Last opened 4h ago by Housekeeping
        </Text>
      </div>

      <Button
        onClick={() => setLocked(!locked)}
        className={`mt-8 flex w-full items-center justify-center gap-2 rounded-xl py-4 font-semibold transition-all ${
          locked
            ? "bg-white text-primary hover:opacity-90"
            : "bg-secondary-container text-on-secondary-container hover:opacity-90"
        }`}
      >
        {locked ? (
          <>
            <Unlock className="h-5 w-5" />
            Unlock Entrance
          </>
        ) : (
          <>
            <Lock className="h-5 w-5" />
            Entrance Locked
          </>
        )}
      </Button>
    </Card>
  );
}

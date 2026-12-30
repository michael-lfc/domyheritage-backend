import { Video, Mic } from "lucide-react";

import Card from "../../../components/Card";
import Button from "../../../components/Button";
import Text from "../../../components/Text";

export default function LiveCameraCard() {
  return (
    <Card className="relative overflow-hidden rounded-[20px] border border-outline-variant bg-surface-container-lowest shadow-sm">
      {/* Live Badge */}
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full bg-error px-3 py-1">
        <span className="h-2 w-2 animate-pulse rounded-full bg-white" />

        <Text className="text-[10px] font-semibold uppercase tracking-wider text-white">
          Live View - Main Entrance
        </Text>
      </div>

      {/* Camera Preview */}
      <div className="aspect-video w-full bg-surface-dim">
        <img
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuBZ8ti4VLQYE7vVHimqMILYi6Za3Ts3S3EhyIn1iGXIo8xzqfTkWz4W_Q9aQLwRdKjL9XvCC68nbNdlp-_5SvmYzDA7y8uE6DAr0pt7vg6ueOBQlJNmx3bFZeHjRGy93woRWqdbMOR12Ez8TEHHY-utbWg1O7zAoIBzdHHzr3rl0LORxzASSFglXcGbe3QdJQYgaczNnGBBPRYeBFfUGOXfRj-zVz6VgEaWO9XYphTJltcYRlbQG9aZI-tNaPLwncATJLNyE501Y_4"
          alt="Main Entrance CCTV"
          className="h-full w-full object-cover"
        />
      </div>

      {/* Controls */}
      <div className="absolute bottom-0 flex w-full items-center justify-between bg-white/90 p-4 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Button className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary">
            <Video className="h-5 w-5" />
          </Button>

          <Button
            variant="ghost"
            className="flex h-10 w-10 items-center justify-center rounded-lg"
          >
            <Mic className="h-5 w-5" />
          </Button>
        </div>

        <Text className="text-sm text-on-surface-variant">
          Signal Strength: Optimal
        </Text>
      </div>
    </Card>
  );
}

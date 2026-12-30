import Button from "../../../components/Button";
import Card from "../../../components/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import TemperatureDial from "./TemperatureDial";

export default function ClimateControl() {
  return (
    <Card className="rounded-[20px] border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <Heading className="text-xl font-semibold text-primary">
          Climate Control
        </Heading>

        <div className="flex rounded-full bg-surface-container p-1">
          <Button className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-sm">
            Auto
          </Button>

          <Button
            variant="ghost"
            className="rounded-full px-4 py-2 text-sm text-on-surface-variant"
          >
            Manual
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col items-center gap-8 lg:flex-row">
        {/* Temperature Dial */}
        <div className="flex justify-center">
          <TemperatureDial
            temperature={22}
            status="Cooling"
          />
        </div>

        {/* Controls */}
        <div className="flex-1 space-y-6">
          {/* Temperature Slider */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Text>Target Temperature</Text>

              <Text className="font-medium">22°C</Text>
            </div>

            <input
              type="range"
              min={16}
              max={30}
              defaultValue={22}
              className="h-2 w-full cursor-pointer accent-primary"
            />
          </div>

          {/* Fan Speed */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Text>Fan Speed</Text>

              <Text className="font-medium">Medium</Text>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button className="bg-primary-container text-on-primary">
                Low
              </Button>

              <Button className="bg-primary text-on-primary shadow-md">
                Mid
              </Button>

              <Button className="bg-primary-container text-on-primary">
                High
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

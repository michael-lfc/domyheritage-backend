import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import Card from "../../../components/Card";
import UsageBarChart from "./UsageBarChart";

export default function ElectricityUsage() {
  const values = [40, 60, 45, 80, 95, 30, 25];

  const data = [
    { day: "M", value: values[0] },
    { day: "T", value: values[1] },
    { day: "W", value: values[2] },
    { day: "T", value: values[3] },
    { day: "F", value: values[4] },
    { day: "S", value: values[5] },
    { day: "S", value: values[6] },
  ];

  return (
    <Card className="rounded-[20px] border border-outline-variant bg-surface-container-lowest p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-container/30">
            <span className="material-symbols-outlined text-secondary">
              bolt
            </span>
          </div>

          <div>
            <Heading className="text-base font-semibold text-primary">
              Electricity Usage
            </Heading>

            <Text className="text-sm text-on-surface-variant">
              Daily Average: 12 kWh
            </Text>
          </div>
        </div>

        <span className="font-bold text-error">+2.4%</span>
      </div>

      <UsageBarChart
        data={data}
        color="#0B4D91"
      />
    </Card>
  );
}

import Card from "../../../components/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import UsageBarChart from "./UsageBarChart";

export default function WaterUsage() {
  const values = [70, 50, 60, 40, 30, 20, 15];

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
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container/20">
            <span className="material-symbols-outlined text-primary">
              water_drop
            </span>
          </div>

          <div>
            <Heading className="text-base font-semibold text-primary">
              Water Consumption
            </Heading>

            <Text className="text-sm text-on-surface-variant">
              Daily Average: 180L
            </Text>
          </div>
        </div>

        <span className="font-bold text-secondary">-1.2%</span>
      </div>

      <UsageBarChart
        data={data}
        color="#D97706"
      />
    </Card>
  );
}

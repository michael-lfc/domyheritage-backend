import Card from "../../../components/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";

interface FeatureCardProps {
  title: string;
  description: string;
}

const FeatureCard = ({
  title,
  description,
}: FeatureCardProps) => {
  return (
    <Card className="rounded-2xl p-8 text-center shadow-sm hover:shadow-lg transition">
      <Heading level={4}>
        {title}
      </Heading>

      <Text className="mt-4">
        {description}
      </Text>
    </Card>
  );
};

export default FeatureCard;

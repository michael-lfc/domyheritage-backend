import Card from "../../../components/Card";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";

interface TestimonialCardProps {
  name: string;
  role: string;
  message: string;
}

const TestimonialCard = ({
  name,
  role,
  message,
}: TestimonialCardProps) => {
  return (
    <Card className="rounded-2xl p-8 shadow-md">
      <Text>"{message}"</Text>

      <Heading level={5} className="mt-6">
        {name}
      </Heading>

      <Text>
        {role}
      </Text>
    </Card>
  );
};

export default TestimonialCard;

import Card from "../../../components/Card";
import Text from "../../../components/Text";

interface PartnerLogoProps {
  name: string;
}

const PartnerLogo = ({
  name,
}: PartnerLogoProps) => {
  return (
    <Card className="flex items-center justify-center rounded-xl p-6 shadow-sm">
      <Text className="font-semibold">
        {name}
      </Text>
    </Card>
  );
};

export default PartnerLogo;

import Card from "../../../components/Card";
import Image from "../../../components/Image";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import Badge from "../../../components/Badge";
import Button from "../../../components/Button";

interface PropertyCardProps {
  title: string;
  location: string;
  price: string;
  image: string;
  badge: string;
}

const PropertyCard = ({
  title,
  location,
  price,
  image,
  badge,
}: PropertyCardProps) => {
  return (
    <Card className="overflow-hidden rounded-2xl shadow-md hover:shadow-xl transition">
      <Image
        src={image}
        alt={title}
        className="h-56 w-full object-cover"
      />

      <div className="space-y-4 p-6">
        <Badge>{badge}</Badge>

        <Heading level={4}>{title}</Heading>

        <Text>{location}</Text>

        <Heading level={5}>{price}</Heading>

        <Button fullWidth>
          View Property
        </Button>
      </div>
    </Card>
  );
};

export default PropertyCard;

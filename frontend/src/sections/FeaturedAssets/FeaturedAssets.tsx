import Container from "../../components/Container";
import Flex from "../../components/Flex";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Button from "../../components/Button";
import FeaturedAssetCard from "./FeaturedAssetCard";
import { properties } from "./data";
import { useNavigate } from "react-router-dom";

export default function FeaturedAssets() {
  const navigate = useNavigate();

  return (
    <section className="bg-white py-24">
      <Container className="max-w-[1280px]">
        <Flex
          justify="between"
          align="end"
          className="mb-12 gap-6 flex-wrap"
        >
          <div>
            <Heading
              level={2}
              className="text-4xl font-bold text-[#00366C]"
            >
              Featured Assets
            </Heading>

            <Text className="mt-3 text-lg text-[#6B7280]">
              Curated investment opportunities across global primary markets.
            </Text>
          </div>

          <Button
            variant="ghost"
            onClick={() => navigate("/property-marketplace")}
            className="group bg-transparent p-0 text-[#00366C] font-semibold hover:bg-transparent"
          >
            <span className="flex items-center gap-2">
              View All Marketplace
              <span className="transition-transform duration-300 group-hover:translate-x-1">
                ↗
              </span>
            </span>
          </Button>
        </Flex>

        <div
          className="
            flex
            gap-6
            overflow-x-auto
            pb-6
            snap-x
            snap-mandatory
            scroll-smooth
            [-ms-overflow-style:none]
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
        >
          {properties.map((property) => (
            <FeaturedAssetCard
              key={property.id}
              property={property}
            />
          ))}
        </div>
      </Container>
    </section>
  );
}

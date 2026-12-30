import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Button from "../../components/Button";
import Icon from "../../components/Icon";
import {
  BadgeCheck,
  Landmark,
  TrendingUp,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function InvestmentOpportunitiesModule() {
  const navigate = useNavigate();
  return (
    <section className="relative overflow-hidden bg-primary-container py-unit-xl text-white">
      <div className="absolute right-0 top-0 opacity-5">
        <Landmark
          size={320}
          strokeWidth={1}
        />
      </div>

      <Container className="relative z-10">
        <div className="grid items-center gap-unit-xl lg:grid-cols-2">
          <div>
            <Heading
              level={2}
              className="mb-unit-md text-white"
            >
              Democratizing Ultra-Prime Real Estate
            </Heading>

            <Text
              color="white"
              className="mb-unit-xl opacity-90"
            >
              Through our proprietary fractional ownership model,
              institutional-grade assets are now accessible. Own a
              percentage of the world's most stable property markets
              with complete legal transparency.
            </Text>

            <div className="mb-unit-xl space-y-unit-lg">
              <div className="flex items-start gap-unit-md">
                <div className="rounded-lg bg-heritage-gold/20 p-unit-sm">
                  <Icon
                    icon={BadgeCheck}
                    color="gold"
                    size="lg"
                  />
                </div>

                <div>
                  <Heading
                    level={5}
                    className="mb-1 text-white"
                  >
                    Legally Bound Title Deeds
                  </Heading>

                  <Text
                    color="white"
                    className="opacity-75"
                  >
                    Every ownership fraction is securely registered on
                    the global ledger with direct legal protection.
                  </Text>
                </div>
              </div>

              <div className="flex items-start gap-unit-md">
                <div className="rounded-lg bg-heritage-gold/20 p-unit-sm">
                  <Icon
                    icon={TrendingUp}
                    color="gold"
                    size="lg"
                  />
                </div>

                <div>
                  <Heading
                    level={5}
                    className="mb-1 text-white"
                  >
                    Instant Liquidity Market
                  </Heading>

                  <Text
                    color="white"
                    className="opacity-75"
                  >
                    Buy and sell your property holdings anytime through
                    our secure global marketplace.
                  </Text>
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() => navigate("/invest")}
              className="border-white text-white hover:bg-white hover:text-primary"
            >
              Calculate Your Potential ROI
            </Button>
          </div>

          <div className="rounded-property border border-white/10 bg-white/10 p-unit-xl backdrop-blur-xl">
            <Heading
              level={3}
              centered
              className="mb-unit-xl text-white"
            >
              Average Portfolio Performance 2023
            </Heading>

            <div className="space-y-unit-lg">
              <div className="flex items-end justify-between border-b border-white/10 pb-unit-sm">
                <Text
                  color="white"
                  className="opacity-70"
                >
                  Portfolio Net Yield
                </Text>

                <span className="text-4xl font-bold text-heritage-gold">
                  7.8%
                </span>
              </div>

              <div className="flex items-end justify-between border-b border-white/10 pb-unit-sm">
                <Text
                  color="white"
                  className="opacity-70"
                >
                  Capital Appreciation
                </Text>

                <span className="text-4xl font-bold">
                  14.2%
                </span>
              </div>

              <div className="flex items-end justify-between border-b border-white/10 pb-unit-sm">
                <Text
                  color="white"
                  className="opacity-70"
                >
                  Active Investors
                </Text>

                <span className="text-4xl font-bold">
                  12.5k
                </span>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

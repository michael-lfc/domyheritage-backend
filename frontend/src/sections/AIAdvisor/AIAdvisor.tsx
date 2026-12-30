import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Button from "../../components/Button";
import Icon from "../../components/Icon";
import {
  Bot,
  CheckCircle2,
  Orbit,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function AIAdvisor() {
  return (
    <section className="relative overflow-hidden bg-white py-unit-xl">
      <Container>
        <div className="grid items-center gap-unit-xl lg:grid-cols-2">
          {/* AI Visual */}
          <div className="order-2 lg:order-1">
            <div className="relative mx-auto aspect-square w-full max-w-lg">
              <div className="absolute inset-0 rounded-full bg-primary/5 blur-3xl" />

              <div className="glass-panel animate-pulse-slow relative z-10 rounded-property border border-primary/20 p-unit-lg shadow-2xl">
                <div className="mb-unit-lg flex items-center gap-unit-sm">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary">
                    <Icon
                      icon={Bot}
                      color="white"
                      size="lg"
                    />
                  </div>

                  <div>
                    <Heading
                      level={5}
                      color="primary"
                    >
                      Heritage AI Advisor
                    </Heading>

                    <Text
                      size="sm"
                      className="flex items-center gap-2 text-green-600"
                    >
                      <span className="h-2 w-2 rounded-full bg-green-500" />
                      Live Market Analysis
                    </Text>
                  </div>
                </div>

                <div className="space-y-unit-md">
                  <div className="mr-8 rounded-xl rounded-tl-none bg-surface-container p-unit-md">
                    <Text>
                      Analyzing "Belgravia Regency Estate"
                      appreciation trajectory...
                    </Text>
                  </div>

                  <div className="ml-8 rounded-xl rounded-tr-none bg-primary/10 p-unit-md text-right">
                    <Text
                      color="primary"
                      weight="medium"
                    >
                      Recommendation: Strong Buy. Historical data
                      suggests 15% growth within 24 months due to
                      upcoming infrastructure developments.
                    </Text>
                  </div>

                  <div className="mr-8 flex items-center gap-unit-sm rounded-xl rounded-tl-none bg-surface-container p-unit-md">
                    <Icon
                      icon={Orbit}
                      color="primary"
                    />

                    <Text>
                      3D Spatial Insight: Structural integrity verified
                      at 98%.
                    </Text>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="order-1 lg:order-2">
            <span className="mb-unit-sm block uppercase tracking-[0.2em] text-heritage-gold">
              Intelligence Driven
            </span>

            <Heading
              level={2}
              color="primary"
              className="mb-unit-md"
            >
              Navigate Markets with AI Clarity
            </Heading>

            <Text
              color="secondary"
              className="mb-unit-xl"
            >
              Our Heritage AI Advisor processes trillions of data
              points—from global political shifts to local zoning
              changes—to provide institutional-grade property insights
              and 3D architectural analysis.
            </Text>

            <ul className="mb-unit-xl space-y-unit-md">
              <li className="flex items-center gap-unit-sm">
                <Icon
                  icon={CheckCircle2}
                  color="primary"
                />
                <Text>
                  Predictive ROI modeling based on 50-year cycles
                </Text>
              </li>

              <li className="flex items-center gap-unit-sm">
                <Icon
                  icon={CheckCircle2}
                  color="primary"
                />
                <Text>
                  Real-time architectural health monitoring
                </Text>
              </li>

              <li className="flex items-center gap-unit-sm">
                <Icon
                  icon={CheckCircle2}
                  color="primary"
                />
                <Text>
                  24/7 concierge for multi-jurisdictional tax
                  optimization
                </Text>
              </li>
            </ul>

            <Link to="/ai-assistant">
              <Button variant="outline">
                Meet Your Advisor
              </Button>
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

import { useNavigate } from "react-router-dom";
import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Button from "../../components/Button";
import { ArrowRight } from "lucide-react";

export default function Hero() {
  const navigate = useNavigate();

  return (
    <section className="relative flex min-h-[90vh] items-center overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 z-10 bg-gradient-to-r from-primary/80 to-transparent" />

        <div
          className="h-full w-full bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://lh3.googleusercontent.com/aida-public/AB6AXuAh8Xn1wCxsU-9D2YO7pXHDa4OGL46vfM78H5iK-dsPTwILAClOR9gcOFqVeh5aK5eYwvvJAiXmOz9z6-cjbvFmNxKqB1eiLEi8f50DSPwsw26minbp-aC61oQqr_TLKK7Obz2dUdstwhbJJ-CzQVaNh1rcqLLHoZzDQ3SKmZTk9YOLdGL5e9L1UkIrEMHgrhx9FeXkflnSKdAx-rFHJY7fbebda3olx46UCmmjweojCPrxBu9FEbEc7lLpAI-TU31j8wWXD9SuhCg')",
          }}
        />

      </div>

      <Container className="relative z-20">
        <div className="max-w-2xl text-white">
          <Heading
            level={1}
            color="white"
            className="mb-unit-md animate-fade-in"
          >
            Secure Your Property Legacy
          </Heading>

          <Text
            color="white"
            size="lg"
            className="mb-unit-xl opacity-90"
          >
            The definitive ecosystem for high-net-worth investors. Unify
            discovery, management, and blockchain-verified ownership in one
            seamless institutional-grade platform.
          </Text>

          <div className="flex flex-wrap gap-unit-md">
            <Button
              onClick={() => navigate("/property-search-filters")}
              className="bg-heritage-gold px-8 flex items-center gap-2"
            >
              Explore Assets
              <ArrowRight size={18} />
            </Button>

            <Button
              variant="ghost" 
              onClick={() => navigate("/property-owner-performance-dashboard")}
              className="glass-panel border border-white/30 px-8 py-4 text-white hover:bg-white/10"
            >
              View Performance
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}

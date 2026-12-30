import { Link } from "react-router-dom";

import Container from "../../../components/Container";
import Section from "../../../components/Section";
import Grid from "../../../components/Grid";
import Flex from "../../../components/Flex";
import Stack from "../../../components/Stack";
import Heading from "../../../components/Heading";
import Text from "../../../components/Text";
import Button from "../../../components/Button";
import Image from "../../../components/Image";
import Badge from "../../../components/Badge";

const HeroSection = () => {
  return (
    <Section className="bg-gradient-to-br from-slate-50 to-white overflow-hidden">
      <Container>

        <Grid
          columns={2}
          className="items-center gap-16 py-20 lg:py-28"
        >

          <Stack spacing="8">

            <Badge>
              Nigeria's Smart Property Ecosystem
            </Badge>

            <Heading level={1}>
              Find, Buy, Sell & Invest In Verified Properties.
            </Heading>

            <Text size="lg">
              Domyheritage connects buyers,
              sellers, investors and agents on one
              trusted digital property ecosystem.
            </Text>

            <Flex gap="4" wrap="wrap">

              <Link to="/properties">
                <Button>
                  Explore Properties
                </Button>
              </Link>

              <Link to="/register">
                <Button
                  variant="outline"
                >
                  Get Started
                </Button>
              </Link>

            </Flex>

          </Stack>

          <div className="relative">

            <Image
              src="/images/hero-property.png"
              alt="Luxury Property"
              className="rounded-3xl shadow-2xl"
            />

          </div>

        </Grid>

      </Container>
    </Section>
  );
};

export default HeroSection;

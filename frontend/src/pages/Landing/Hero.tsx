import Container from "../../components/Container";
import Flex from "../../components/Flex";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Button from "../../components/Button";

export default function Hero() {
  return (
    <section className="relative min-h-screen overflow-hidden text-white">

      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1800&auto=format&fit=crop')",
        }}
      />

      <div className="absolute inset-0 bg-black/60" />

      <Container className="relative z-10 h-screen">

        <Flex
          direction="col"
          justify="center"
          className="h-full max-w-3xl gap-8"
        >

          <Heading
            level={1}
            className="text-5xl md:text-7xl font-bold leading-tight"
          >
            Secure Your Property Legacy
          </Heading>

          <Text className="text-xl text-slate-200">
            The definitive ecosystem for discovering,
            investing, managing and securing premium
            real estate across the world.
          </Text>

          <Flex gap="4">

            <Button>
              Explore Assets
            </Button>

            <Button variant="outline">
              View Performance
            </Button>

          </Flex>

        </Flex>

      </Container>

    </section>
  );
}

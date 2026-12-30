import Heading from "../../../components/Heading";
import Text from "../../../components/Text";

export default function WelcomeBanner() {
  return (
    <section className="mb-10">
      <Heading className="text-3xl font-bold text-primary md:text-4xl">
        Welcome home, Heritage Member
      </Heading>

      <Text className="mt-2 text-on-surface-variant">
        Your residence is secure and optimized for your arrival.
      </Text>
    </section>
  );
}

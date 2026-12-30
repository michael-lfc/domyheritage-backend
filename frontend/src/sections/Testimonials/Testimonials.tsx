import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";

const testimonials = [
  {
    name: "James Robertson",
    role: "Property Investor",
    quote:
      "DomyHeritage completely changed the way I invest internationally. Everything is transparent and secure.",
  },
  {
    name: "Amina Hassan",
    role: "Real Estate Developer",
    quote:
      "The AI insights and blockchain verification gave our investors confidence from day one.",
  },
  {
    name: "David Chen",
    role: "Portfolio Manager",
    quote:
      "Managing multiple properties across countries has never been this simple.",
  },
];

export default function Testimonials() {
  return (
    <section className="py-24 bg-white">
      <Container>

        <div className="text-center max-w-3xl mx-auto mb-16">

          <Heading level={2} className="mb-4">
            Testimonials & Success Stories
          </Heading>

          <Text color="secondary">
            Hear from investors and partners who trust DomyHeritage to
            protect and grow their property portfolios.
          </Text>

        </div>

        <div className="grid gap-8 lg:grid-cols-3">

          {testimonials.map((item) => (

            <article
              key={item.name}
              className="rounded-2xl border bg-slate-50 p-8 shadow-sm hover:shadow-lg transition"
            >

              <div className="mb-6 text-4xl">
                ⭐⭐⭐⭐⭐
              </div>

              <Text className="italic mb-8">
                "{item.quote}"
              </Text>

              <Heading level={5}>
                {item.name}
              </Heading>

              <Text
                size="sm"
                color="secondary"
              >
                {item.role}
              </Text>

            </article>

          ))}

        </div>

      </Container>
    </section>
  );
}

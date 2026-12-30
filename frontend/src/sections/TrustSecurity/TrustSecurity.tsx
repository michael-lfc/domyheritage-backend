import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";
import Card from "../../components/Card";
import Icon from "../../components/Icon";
import Button from "../../components/Button";
import {
  ShieldCheck,
  Wallet,
  FileCheck,
  Scale,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function TrustSecurity() {
  return (
    <section className="border-y border-outline-variant bg-surface-container-low py-unit-xl">
      <Container>
        <div className="mx-auto mb-unit-xl max-w-2xl text-center">
          <div className="mx-auto mb-unit-lg flex h-24 w-24 items-center justify-center rounded-full border-2 border-heritage-gold bg-white shadow-lg">
            <Icon
              icon={ShieldCheck}
              size="xl"
              color="gold"
              strokeWidth={2.2}
            />
          </div>

          <Heading
            level={2}
            color="primary"
            className="mb-unit-md"
          >
            Immutable Proof of Legacy
          </Heading>

          <Text color="secondary">
            Every asset, document, and transaction is secured by the
            DomyHeritage Blockchain Registry. Your world is preserved in
            a permanent, tamper-proof digital vault.
          </Text>
        </div>

        <div className="grid gap-unit-lg md:grid-cols-3">
          <Card
            className="border border-outline-variant bg-white text-center"
            padding="lg"
            hoverable
          >
            <div className="mb-unit-md flex justify-center">
              <Icon
                icon={Wallet}
                size="xl"
                color="primary"
              />
            </div>

            <Heading
              level={5}
              className="mb-unit-sm"
            >
              Digital Document Vault
            </Heading>

            <Text color="secondary">
              Encrypted storage for deeds, tax records, contracts and
              private historical documentation.
            </Text>
          </Card>

          <Card
            className="border border-outline-variant bg-white text-center"
            padding="lg"
            hoverable
          >
            <div className="mb-unit-md flex justify-center">
              <Icon
                icon={FileCheck}
                size="xl"
                color="primary"
              />
            </div>

            <Heading
              level={5}
              className="mb-unit-sm"
            >
              Chain of Custody
            </Heading>

            <Text color="secondary">
              A transparent ownership history that removes uncertainty
              and strengthens trust across every transaction.
            </Text>
          </Card>

          <Card
            className="border border-outline-variant bg-white text-center"
            padding="lg"
            hoverable
          >
            <div className="mb-unit-md flex justify-center">
              <Icon
                icon={Scale}
                size="xl"
                color="primary"
              />
            </div>

            <Heading
              level={5}
              className="mb-unit-sm"
            >
              Jurisdictional Compliance
            </Heading>

            <Text color="secondary">
              Automated legal verification across 45+ global property
              markets, ensuring every investment meets regulatory
              standards.
            </Text>
          </Card>
        </div>

        <div className="mt-unit-xl flex justify-center">
          <Link to="/security">
            <Button variant="outline">
              Explore Security
            </Button>
          </Link>
        </div>
      </Container>
    </section>
  );
}

import Container from "../../components/Container";
import Heading from "../../components/Heading";
import Text from "../../components/Text";

export default function Footer() {
  return (
    <footer className="bg-primary py-unit-xl text-white">
      <Container>
        <div className="grid grid-cols-1 gap-unit-xl border-b border-white/10 pb-unit-xl md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-unit-md">
            <div className="flex items-center gap-unit-sm">
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCodf09q-_GaOTV77IlwqUmKQUF2BLa-nxmH5ZYVn02YG8hewvPjXjU8ki-Ya9Ly_MhNdhIWiYOeKIZkrwQQRm98cXGXhyjnu_xnqXhmY5whL_vrUdJ6DHDz_Fcx2b_ZWmE9BxinaBkxGcNAF9hopKRof5WI6JMbyI7oCTVxix9zFaoGYdU-oQpz1E_EM1UcvyIh3CKL1ldwscisElmpck5txYL-zZECMBILA-sU9oI-h4Q0l2kj_-HONFba3jrOUaNpKcP-MSKyvs"
                alt="DomyHeritage Logo"
                className="h-12 w-12 brightness-0 invert"
              />

              <Heading
                level={4}
                color="white"
              >
                DomyHeritage
              </Heading>
            </div>

            <Text
              color="white"
              size="sm"
              className="opacity-70"
            >
              The world's premier gateway for luxury property investment and
              legacy documentation. Institutional security, retail
              accessibility.
            </Text>

            <div className="flex gap-unit-md">
              <a
                href="#"
                className="opacity-60 transition-opacity hover:opacity-100"
              >
                <span className="material-symbols-outlined">public</span>
              </a>

              <a
                href="#"
                className="opacity-60 transition-opacity hover:opacity-100"
              >
                <span className="material-symbols-outlined">shield</span>
              </a>

              <a
                href="#"
                className="opacity-60 transition-opacity hover:opacity-100"
              >
                <span className="material-symbols-outlined">analytics</span>
              </a>
            </div>
          </div>

          {/* Marketplace */}
          <div>
            <Heading
              level={5}
              className="mb-unit-lg text-heritage-gold"
            >
              Marketplace
            </Heading>

            <ul className="space-y-unit-sm">
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Residential Assets</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Commercial Yield</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Historic Estates</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">New Developments</a></Text></li>
            </ul>
          </div>

          {/* Platform */}
          <div>
            <Heading
              level={5}
              className="mb-unit-lg text-heritage-gold"
            >
              Platform
            </Heading>

            <ul className="space-y-unit-sm">
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Fractional Portal</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Asset Management</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Security Registry</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">AI Advisor API</a></Text></li>
            </ul>
          </div>

          {/* Institutional */}
          <div>
            <Heading
              level={5}
              className="mb-unit-lg text-heritage-gold"
            >
              Institutional
            </Heading>

            <ul className="space-y-unit-sm">
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Partner Program</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Legal Framework</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Privacy Policy</a></Text></li>
              <li><Text color="white" size="sm" className="opacity-70 hover:text-heritage-gold"><a href="#">Investor Relations</a></Text></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-unit-md pt-unit-xl md:flex-row">
          <Text
            color="white"
            size="sm"
            className="opacity-50"
          >
            © 2024 DomyHeritage Institutional Group. All rights reserved.
          </Text>

          <div className="flex gap-unit-xl">
            <Text color="white" size="sm" className="opacity-50">London</Text>
            <Text color="white" size="sm" className="opacity-50">Dubai</Text>
            <Text color="white" size="sm" className="opacity-50">New York</Text>
            <Text color="white" size="sm" className="opacity-50">Singapore</Text>
          </div>
        </div>
      </Container>
    </footer>
  );
}

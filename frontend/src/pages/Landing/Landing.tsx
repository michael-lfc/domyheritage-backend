// src/pages/Landing/Landing.tsx

import Navbar from "../../components/Navbar";
import Hero from "../../sections/Hero/Hero";
import FeaturedAssets from "../../sections/FeaturedAssets/FeaturedAssets";
import InvestmentOpportunitiesModule from "../../sections/InvestmentOpportunitiesModule/InvestmentOpportunitiesModule";
import AIAdvisor from "../../sections/AIAdvisor/AIAdvisor";
import TrustSecurity from "../../sections/TrustSecurity/TrustSecurity";
import Footer from "../../sections/Footer/Footer";

export default function Landing() {
  return (
    <>
      <Navbar />

      <section id="home">
        <Hero />
      </section>

      <section id="featuredassets">
        <FeaturedAssets />
      </section>

      <section id="investmentmodule">
        <InvestmentOpportunitiesModule />
      </section>

      <section id="aiadvisor">
        <AIAdvisor />
      </section>

      <section id="trustsecurity">
        <TrustSecurity />
      </section>

      <section id="footer">
        <Footer />
      </section>
    </>
  );
}

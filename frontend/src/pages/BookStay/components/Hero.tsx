const Hero = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#eaf2ff] via-[#f7f9fc] to-[#f7f9fc] px-5 pb-8 pt-12 md:px-12 md:pb-12 md:pt-16">
      <div className="absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[#d5e3ff] opacity-40 blur-3xl" />

      <div className="relative mx-auto max-w-[1280px]">
        <div className="max-w-3xl">
          <span className="mb-3 inline-block text-[10px] font-bold uppercase tracking-[0.25em] text-[#795900]">
            DomyHeritage Hospitality
          </span>

          <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#00366c] md:text-[40px] md:leading-[48px]">
            Luxury stays, curated for heritage.
          </h1>

          <p className="mt-3 max-w-2xl text-base leading-7 text-[#424751] md:text-lg">
            Experience the pinnacle of hospitality in some of the world's most
            remarkable destinations.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Hero;

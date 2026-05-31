// New component: e.g. LandingTrustLogos.tsx
export default function LandingTrustLogos() {
  const partners = [
    "Urban Pizza",
    "Presto Pizza",
    "Cheesy Bite",
    "Nano's Pizza Bite",
    // Add more later when ready
  ];

  return (
    <section className="py-16 sm:py-20 md:py-24 bg-white border-t border-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 md:px-16 text-center">
        {/* Title */}
        <h3
          className="mb-8 text-xl sm:text-2xl md:text-3xl font-bold"
          style={{
            fontFamily: "Merriweather, Georgia, serif",
            color: "hsl(210 20% 10%)",
          }}
        >
          Pizza Shops Growing with OrderSlice
        </h3>

        {/* All brand names in a single horizontal line */}
        <div
          className="flex flex-wrap justify-center items-center gap-6 sm:gap-10 md:gap-12 lg:gap-16 text-center"
        >
          {partners.map((name) => (
            <p
              key={name}
              className="text-base sm:text-lg md:text-xl font-medium text-gray-800 whitespace-nowrap"
            >
              {name}
            </p>
          ))}
        </div>

        {/* Trust note – short & professional */}
        <p
          className="mt-10 text-sm sm:text-base text-gray-500 max-w-2xl mx-auto"
        >
          Join the growing list of local pizza shops already using OrderSlice to take more online orders with less hassle.
        </p>
      </div>
    </section>
  );
}
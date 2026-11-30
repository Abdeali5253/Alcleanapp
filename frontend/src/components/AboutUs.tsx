import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Target, Eye, Award, Users } from "lucide-react";
import { UnifiedHeader } from "./UnifiedHeader";
import { brand, isAlbizco } from "../config/brand";

export function AboutUs() {
  const navigate = useNavigate();

  if (isAlbizco) {
    return <div className="min-h-screen bg-gray-50 pb-20"><UnifiedHeader/><main className="mx-auto max-w-4xl px-4 py-6"><div className="mb-6 flex items-center gap-3"><button type="button" aria-label="Go back" onClick={() => window.history.length > 1 ? navigate(-1) : navigate("/account")} className="flex h-10 w-10 items-center justify-center rounded-lg border bg-white text-gray-700"><ChevronLeft size={24}/></button><div><h1 className="text-2xl text-gray-900">About {brand.name}</h1><p className="text-gray-600">Corporate gifts, promotional products and personalized ideas</p></div></div><section className="mb-6 rounded-2xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-primary-dark)] p-6 text-white"><h2 className="mb-3 text-xl">Who we are</h2><p className="text-white/90">Albizco helps companies and individuals source memorable gifts, promotional items and custom-branded products. From ready stock to large corporate requirements, our team supports selection, printing, packaging and nationwide delivery.</p></section><div className="mb-6 grid grid-cols-2 gap-4"><article className="rounded-2xl border bg-white p-4 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-primary)]/10"><Target className="text-[var(--brand-primary)]"/></div><h3>Best value</h3><p className="mt-2 text-sm text-gray-600">Competitive options for one gift or a complete campaign</p></article><article className="rounded-2xl border bg-white p-4 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#DCEBFF]"><Eye className="text-[#3B3FB8]"/></div><h3>Creative support</h3><p className="mt-2 text-sm text-gray-600">Ideas, personalization and printing for every occasion</p></article><article className="rounded-2xl border bg-white p-4 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1C7]"><Award className="text-[#8A6810]"/></div><h3>Quality first</h3><p className="mt-2 text-sm text-gray-600">Products selected for presentation, utility and durability</p></article><article className="rounded-2xl border bg-white p-4 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#ECE4FF]"><Users className="text-[#3B3FB8]"/></div><h3>Business ready</h3><p className="mt-2 text-sm text-gray-600">Bulk quotations, branded kits and delivery across Pakistan</p></article></div><section className="mb-6 rounded-2xl border bg-white p-6"><h2 className="mb-4 text-xl">What we offer</h2><ul className="space-y-3 text-gray-700"><li>Corporate gifts, premiums, souvenirs and promotional giveaways</li><li>Personalized mugs, bottles, key chains, leather goods and desk items</li><li>Trophies, awards, welcome kits and event requirements</li><li>Screen, pad, sublimation and digital printing coordination</li></ul></section><div className="rounded-2xl bg-[var(--brand-soft)] p-6 text-center"><h2 className="text-xl">Planning a company order?</h2><p className="mb-4 mt-2 text-gray-600">Share quantities and branding requirements with our business team.</p><Link to="/quotation" className="inline-flex rounded-xl bg-[var(--brand-primary)] px-6 py-3 font-semibold text-white">Request quotation</Link></div></main></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <UnifiedHeader />

      <main className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            type="button"
            aria-label="Go back"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
                return;
              }
              navigate("/account");
            }}
            className="w-10 h-10 flex-shrink-0 rounded-lg border border-gray-200 bg-white text-gray-700 flex items-center justify-center hover:bg-gray-100 transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <div>
            <h1 className="text-gray-900 text-2xl">About AlClean</h1>
            <p className="text-gray-600">Your trusted partner in cleaning solutions</p>
          </div>
        </div>

        {/* Hero Section */}
        <div className="bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-primary-dark)] rounded-2xl p-6 text-white mb-6">
          <h2 className="text-xl mb-3">Who We Are</h2>
          <p className="text-white/90">
            AlClean is Pakistan's leading provider of
            professional-grade cleaning chemicals and equipment.
            We are committed to delivering high-quality products
            that make cleaning easier, more efficient, and
            environmentally friendly.
          </p>
        </div>

        {/* Values Grid */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white rounded-2xl p-4 border border-gray-200 text-center">
            <div className="w-12 h-12 bg-[var(--brand-primary)]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Target size={24} className="text-[var(--brand-primary)]" />
            </div>
            <h3 className="text-gray-900 mb-2">Our Mission</h3>
            <p className="text-gray-600 text-sm">
              To provide premium cleaning solutions that exceed
              expectations
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200 text-center">
            <div className="w-12 h-12 bg-[#00A3E0]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Eye size={24} className="text-[#00A3E0]" />
            </div>
            <h3 className="text-gray-900 mb-2">Our Vision</h3>
            <p className="text-gray-600 text-sm">
              To be the most trusted cleaning brand in Pakistan
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200 text-center">
            <div className="w-12 h-12 bg-[#FFA500]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Award size={24} className="text-[#FFA500]" />
            </div>
            <h3 className="text-gray-900 mb-2">
              Quality First
            </h3>
            <p className="text-gray-600 text-sm">
              Professional-grade products for every cleaning
              need
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-gray-200 text-center">
            <div className="w-12 h-12 bg-[#9B59B6]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Users size={24} className="text-[#9B59B6]" />
            </div>
            <h3 className="text-gray-900 mb-2">Trusted</h3>
            <p className="text-gray-600 text-sm">
              Serving thousands of satisfied customers
              nationwide
            </p>
          </div>
        </div>

        {/* What We Offer */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 mb-6">
          <h2 className="text-gray-900 text-xl mb-4">
            What We Offer
          </h2>
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="w-2 h-2 bg-[var(--brand-primary)] rounded-full mt-2 flex-shrink-0"></div>
              <p className="text-gray-700">
                <span className="text-gray-900">
                  Wide Product Range:
                </span>{" "}
                From fabric detergents to industrial degreasers
              </p>
            </div>
            <div className="flex gap-3">
              <div className="w-2 h-2 bg-[var(--brand-primary)] rounded-full mt-2 flex-shrink-0"></div>
              <p className="text-gray-700">
                <span className="text-gray-900">
                  Professional Equipment:
                </span>{" "}
                Advanced cleaning tools and machinery
              </p>
            </div>
            <div className="flex gap-3">
              <div className="w-2 h-2 bg-[var(--brand-primary)] rounded-full mt-2 flex-shrink-0"></div>
              <p className="text-gray-700">
                <span className="text-gray-900">
                  Expert Support:
                </span>{" "}
                Dedicated team to help you choose the right
                products
              </p>
            </div>
            <div className="flex gap-3">
              <div className="w-2 h-2 bg-[var(--brand-primary)] rounded-full mt-2 flex-shrink-0"></div>
              <p className="text-gray-700">
                <span className="text-gray-900">
                  Nationwide Delivery:
                </span>{" "}
                Serving customers across Pakistan
              </p>
            </div>
          </div>
        </div>

        {/* Our Locations */}
        <div className="bg-white rounded-2xl p-6 border border-gray-200 mb-6">
          <h2 className="text-gray-900 text-xl mb-4">
            Our Locations
          </h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-900">Karachi</span>
              <span className="text-[var(--brand-primary)]">
                Head Office
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-900">Lahore</span>
              <span className="text-gray-600">
                Branch Office
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-gray-900">Rawalpindi</span>
              <span className="text-gray-600">
                Branch Office
              </span>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="bg-gray-100 rounded-2xl p-6 text-center">
          <h2 className="text-gray-900 text-xl mb-2">
            Ready to get started?
          </h2>
          <p className="text-gray-600 mb-4">
            Browse our products or contact us for assistance
          </p>
          <div className="flex gap-3">
            <Link
              to="/products"
              className="flex-1 bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] text-white py-3 rounded-lg transition-colors text-center"
            >
              Shop Now
            </Link>
            <Link
              to="/contact"
              className="flex-1 bg-white hover:bg-gray-50 text-gray-900 py-3 rounded-lg border border-gray-300 transition-colors text-center"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

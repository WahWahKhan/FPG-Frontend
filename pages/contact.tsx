import withLayout from "@/hoc/withLayout";
import { HeaderContact, ItemsContact } from "@/views/Contact";
import BannerHome from "@/views/Home/BannerHome/BannerHome";
import { NextPage } from "next";
import Head from 'next/head';

import JsonLd from "@/modules/JsonLd";
import { breadcrumbList } from "../lib/seo/schema";
import FaqSection from "@/modules/FaqSection";
import { CONTACT_FAQS } from "../lib/seo/faqs";
const ContactPage: NextPage = () => {
  return (
    <>
    <Head>
      <title>Contact Us | FluidPower Group</title>
      <meta name="description" content="Contact FluidPower Group for general queries at info@fluidpowergroup.com.au and order queries at orders@fluidpowergroup.com.au or call 03 4720 3323." />
    </Head>
      <JsonLd id="ld-breadcrumb" data={breadcrumbList([{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }])} />
    <div className="">
      <div className="wrapper px-8 md:px-12 py-6 sm:py-12 lg:py-16  flex flex-col gap-6 sm:gap-16">
        <HeaderContact />

        <ItemsContact />
      </div>
    </div>
<FaqSection id="contact" faqs={CONTACT_FAQS} />
    </>
  );
};

export default ContactPage;

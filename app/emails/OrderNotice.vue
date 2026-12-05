<script setup lang="ts">
// A short order email: a status change for the customer, or a customer's own
// cancel for the admin. The text comes from server/utils/orderEmailContent.ts.
interface Props {
  heading: string
  greeting?: string
  paragraphs: string[]
  buttonText: string
  buttonLink: string
}

defineProps<Props>()
</script>

<template>
  <EHtml>
    <EHead />
    <EPreview>{{ heading }}</EPreview>
    <EBody
      style="
        background-color: #f6f9fc;
        font-family:
          -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Ubuntu,
          sans-serif;
      "
    >
      <EContainer
        style="background-color: #ffffff; margin: 0 auto; padding: 24px 0 48px; max-width: 600px"
      >
        <ESection style="padding: 0 24px">
          <img
            src="https://cdn.timbirotica.ro/uploads/logo.png"
            alt="Timbirotica"
            width="213"
            height="40"
            style="
              height: 40px;
              width: 213px;
              display: block;
              border: 0;
              outline: none;
              text-decoration: none;
            "
          />

          <EHeading
            style="
              font-size: 24px;
              line-height: 1.3;
              font-weight: 700;
              color: #484848;
              margin-top: 48px;
            "
          >
            {{ heading }}
          </EHeading>

          <EText v-if="greeting" style="font-size: 16px; line-height: 24px; color: #525f7f">
            {{ greeting }}
          </EText>
          <EText
            v-for="paragraph in paragraphs"
            :key="paragraph"
            style="font-size: 16px; line-height: 24px; color: #525f7f"
          >
            {{ paragraph }}
          </EText>

          <ESection style="text-align: center; margin-top: 32px; margin-bottom: 32px">
            <EButton
              :href="buttonLink"
              style="
                background-color: #000000;
                border-radius: 4px;
                color: #fff;
                font-size: 16px;
                font-weight: 600;
                text-decoration: none;
                text-align: center;
                padding: 12px 32px;
                display: inline-block;
              "
            >
              {{ buttonText }}
            </EButton>
          </ESection>

          <EHr style="border-color: #e6ebf1; margin: 48px 0 24px" />

          <EText style="font-size: 14px; line-height: 24px; color: #8898aa">
            Eurotimalex SRL<br />
            Strada Drumul Taberei Nr. 92, București<br />
            J2005017160400
          </EText>
        </ESection>
      </EContainer>
    </EBody>
  </EHtml>
</template>

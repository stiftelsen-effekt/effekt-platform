const { Agent, setGlobalDispatcher } = require("undici");
const { callApi } = require("./api");

// Node's fetch gives up after 5 minutes without response headers (UND_ERR_HEADERS_TIMEOUT).
// Some jobs take longer (the Vipps sync runs ~6 minutes), so they are bounded by the
// function's own 900 s timeout instead.
setGlobalDispatcher(new Agent({ headersTimeout: 0, bodyTimeout: 0 }));

/**
 * Responds to any HTTP request.
 *
 * @param {!express:Request} req HTTP request context.
 * @param {!express:Response} res HTTP response context.
 */
exports.default = async (req, res) => {
  // let message = req.query.message || req.body.message || 'Hello World!';

  try {
    switch (req.query.type) {
      case "ocr":
        let ocrresponse = await callApi("https://data.gieffektivt.no/scheduled/ocr/", {
          method: "POST",
        });
        if (ocrresponse.status !== 200) throw new Error("Failed to process OCR");
        res.send("OK");
        break;
      case "avtalegiro":
        let avtalegiroresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/avtalegiro/?notify=true",
          { method: "POST" },
        );
        if (avtalegiroresponse.status !== 200) throw new Error("Failed to process avtalegiro");
        res.send("OK");
        break;
      case "avtalegiro_retry":
        let avtalegiroretryresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/avtalegiro/retry",
          { method: "POST" },
        );
        if (avtalegiroretryresponse.status !== 200)
          throw new Error("Failed to process avtalegiro retry");
        res.send("OK");
        break;
      case "vipps":
        let vippsresponse = await callApi("https://data.gieffektivt.no/scheduled/vipps", {
          method: "POST",
        });
        if (vippsresponse.status !== 200) throw new Error("Failed to process vipps");
        res.send("OK");
        break;
      case "vipps_sync":
        let vippssyncresponse = await callApi("https://data.gieffektivt.no/scheduled/vipps/sync", {
          method: "POST",
        });
        if (vippssyncresponse.status !== 200) throw new Error("Failed to process vipps sync");
        res.send("OK");
        break;
      case "vipps_charges":
        let vippschargesresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/vipps/charges",
          { method: "POST" },
        );
        if (vippschargesresponse.status !== 200) throw new Error("Failed to process vipps charges");
        res.send("OK");
        break;
      case "auth0check":
        let auth0checkresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/auth0/validateusers",
          { method: "GET" },
        );
        if (auth0checkresponse.status !== 200) throw new Error("Failed to process auth0 check");
        res.send("OK");
        break;
      case "followup":
        let followupresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/initiate-follow-ups",
          { method: "POST" },
        );
        if (followupresponse.status !== 200) throw new Error("Failed to process payment follow up");
        res.send("OK");
        break;
      case "mailchimp":
        let mailchimpresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/mailchimp/newsletter/sync",
          { method: "POST" },
        );
        if (mailchimpresponse.status !== 200) throw new Error("Failed to process mailchimp");
        res.send("OK");
        break;
      case "exchangerates":
        let exchangeratesresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/exchange-rates",
          { method: "POST" },
        );
        if (exchangeratesresponse.status !== 200)
          throw new Error("Failed to process exchange rates");
        res.send("OK");
        break;
      case "giftcardsms":
        let giftcardsmsresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/giftcard-sms",
          { method: "POST" },
        );
        if (giftcardsmsresponse.status !== 200) throw new Error("Failed to send gift card SMS");
        res.send("OK");
        break;
      case "impactdiff":
        let impactdiffresponse = await callApi(
          "https://data.gieffektivt.no/scheduled/impact-compat-diff",
          { method: "POST" },
        );
        if (impactdiffresponse.status !== 200)
          throw new Error("Failed to process impact compat diff");
        res.send("OK");
        break;
      default:
        res
          .status(400)
          .send(
            "Missing query parameter {type}, or invalid value (ocr, avtalegiro, avtalegiro_retry, vipps, vipps_sync, vipps_charges, auth0check, followup, mailchimp, exchangerates, giftcardsms, impactdiff are allowed values)",
          );
    }
    return;
  } catch (ex) {
    console.error(ex);
    res.status(500).send("Scheduled job failed");
  }
};

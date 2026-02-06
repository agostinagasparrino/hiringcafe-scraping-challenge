/*
 * Author: Agostina Gasparrino
 * Last Modified: 2026-02-05
 * Retailer Name: Avature ATS (Generic Multi-site)
 */

import fs from 'fs';
import * as cheerio from 'cheerio';

async function scrapeJobDetail(url) {
    try {
        const html = await makeRequest(url, url);
        if (!html) return null;
        const $ = cheerio.load(html);
        const jobTitle = extractFirstMatch($, SITE_CONFIG.title);
        const rawDescription = extractFirstMatch($, SITE_CONFIG.description);
        const location = extractByLabels($, SITE_CONFIG.location.base, SITE_CONFIG.location.labels);
        const date_posted = extractByLabels($, SITE_CONFIG.date_posted.base, SITE_CONFIG.date_posted.labels);
        let jobId = extractByLabels($, SITE_CONFIG.job_id.base, SITE_CONFIG.job_id.labels);

        if (!jobId || jobId === "N/A") {
            const match = url.match(/\/(\d+)\/?$/);
            jobId = match ? match[1] : "N/A";
        }


        return {
            jobId,
            jobTitle,
            jobDescription: clean(rawDescription),
            location,
            date_posted,
            applicationUrl: url
        };
    } catch {
        return null;
    }
}

export async function run(input) {
    const sites = JSON.parse(fs.readFileSync('./avature_sites.json', 'utf8'));
    const masterJobStore = {};

    for (const site of sites) {
        console.log(`Processing Site: ${site.url}`);
        masterJobStore[site.url] = [];

        const currentLimitPage = site.limit_page || 1;
        const currentLimitRank = site.limit_rank || 10;

        let rank = 1;
        let pageNumber = 1;
        let lastPageNumber = 1;
        let hasMorePages = true;

        while (hasMorePages) {
            const recordsPerPage = 20;
            const offset = (pageNumber - 1) * recordsPerPage;
            const url = `${site.url}/SearchJobs/?jobRecordsPerPage=${recordsPerPage}&jobOffset=${offset}`;

            const htmlList = await makeRequest(url, site.url);
            if (!htmlList) break;

            const $list = cheerio.load(htmlList);

            if (pageNumber === 1) {
                lastPageNumber = scrapeLastPageNumber($list, recordsPerPage);
                console.log(`Total pages: ${lastPageNumber}`);
            }

            const jobLinks = extractJobLinks(htmlList, site.url);
            if (jobLinks.length === 0) break;

            for (const link of jobLinks) {
                const jobInfo = await scrapeJobDetail(link);

                if (jobInfo) {
                    addNavigationFields(jobInfo, pageNumber, rank);
                    addMandatoryFields(jobInfo, input);
                    masterJobStore[site.url].push(jobInfo);
                }

                if (rank >= currentLimitRank) {
                    hasMorePages = false;
                    break;
                }
                rank++;
                await new Promise(r => setTimeout(r, 500));
            }

            if (pageNumber >= currentLimitPage || pageNumber >= lastPageNumber) {
                hasMorePages = false;
            } else {
                pageNumber++;
            }
        }
    }

    saveFinalOutput(masterJobStore);
}

function extractByLabels($, baseSelector, labels) {
    const fields = $(baseSelector);
    for (const field of fields.toArray()) {
        const fieldText = $(field).text().toLowerCase();
        for (const label of labels) {
            if (fieldText.includes(label.toLowerCase())) {
                const value = $(field).find('.article__content__view__field__value').text().trim();
                if (value) return value;
            }
        }
    }
    return "N/A";
}

const SITE_CONFIG = {
    title: [
        'h1',
        'h2.banner__text__title',
        '.article__content__view__field__value'
    ],

    description: [
        '.article__content__view'
    ],

    location: {
        base: '.article__content__view__field',
        labels: [
            'Location',
            'Work Location',
            'Primary Location',
            'City'
        ]
    },

    date_posted: {
        base: '.article__content__view__field',
        labels: [
            'Posted',
            'Posted Date',
            'Date Posted',
            'Publication Date',
            'Date'
        ]
    },

    job_id: {
        base: '.article__content__view__field',
        labels: [
            'Job #',
            'Ref #',
            'Requisition #',
            'Job ID'
        ]
    }
}

function extractFirstMatch($, selectors) {
    for (const sel of selectors) {
        const el = $(sel).first();
        if (el.length) {
            const text = el.text().trim();
            if (text) return text;
        }
    }
    return "N/A";
}

async function makeRequest(url, referer) {
    try {
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Referer': referer,
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
        if (!res.ok) {
            console.log(`Network Error: [Status ${res.status}] at URL: ${url}`);
        }
        return res.ok ? await res.text() : null;
    } catch (e) {
        console.log(`Connection Error: ${e.message}`);
        return null;
    }
}

function extractJobLinks(html, baseUrl) {
    const links = [...html.matchAll(/href="([^"]+\/JobDetail\/[^"]+)"/gi)].map(m =>
        m[1].startsWith('http') ? m[1] : `${new URL(baseUrl).origin}${m[1]}`
    );
    return [...new Set(links)];
}

function scrapeLastPageNumber($, recordsPerPage) {
    const totalText = $('.list-controls__text, .portal-list-pagination-summary').first().text().trim();
    const match = totalText.match(/of\s+(\d+)/i);
    if (match && match[1]) {
        const totalJobs = parseInt(match[1], 10);
        return Math.ceil(totalJobs / recordsPerPage);
    }
    return 1;
}

function clean(description) {
    let text = description.replace(/(<([^>]+)>)/gi, "").replaceAll("&nbsp;", " ")
        .replaceAll("&amp;", "&").replaceAll("&rsquo;", "'").replaceAll("&hellip;", "...")
        .replaceAll("&ccedil;", "ç").replaceAll("&atilde;", "ã").replaceAll("&iacute;", "í")
        .replaceAll("&otilde;", "õ").replaceAll("&ecirc;", "ê").replaceAll("&aacute;", "á")
        .replaceAll("&eacute;", "é").replaceAll("&oacute;", "ó")
        .replaceAll("&acirc;", "â").replaceAll("&uacute;", "ú").replaceAll("&ntilde;", "ñ")
        .replaceAll("&Ntilde;", "Ñ").replace(/[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '');
    return text.replace(/\s+/g, ' ').trim();
}

function addNavigationFields(info, pageNumber, rank) {
    info.page_number = pageNumber;
    info.rank = rank;
}

function addMandatoryFields(info, input) {
    info.fetch_datetime = new Date().toISOString();
}

function saveFinalOutput(data) {
    fs.writeFileSync('./final_output.json', JSON.stringify(data, null, 2));
}

const input = {};
run(input).catch(err => console.error("Critical Error:", err));

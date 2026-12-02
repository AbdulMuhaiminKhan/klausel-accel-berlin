# Real-world test sources

Templates are downloaded locally and converted with `pdftotext` (text unchanged). They are not committed because their licences are unclear. To reproduce, download each PDF and run `pdftotext <file>.pdf data/real/templates/<type>-<name>.txt`.

| File | Source |
|---|---|
| rental-oerag.txt | ÖRAG, Wohnungs-Mietvertrag Mustervorlage: https://www.oerag.de/export/sites/oerag/_resources/downloads/service/mustervorlagen/Wohnungs-Mietvertrag-Mustervorlagen-OERAG.pdf |
| rental-vwe.txt | Verband Wohneigentum, Mustermietvertrag: https://www.verband-wohneigentum.de/ensdorf/downloadmime/205563/Mustermietvertrag.pdf |
| rental-haufe.txt | Haufe, Mietvertrag (deutsch): https://www.haufe.de/download/mietvertrag-deutsch-564168.pdf |
| rental-hausundgrund.txt | Haus & Grund Norderstedt, Mietvertrag: https://www.hausundgrund.de/verein/norderstedt/sites/default/files/ov/downloads/mietvertrag-fluechtlinge.pdf |
| employment-ihk.txt | IHK, Muster für einen unbefristeten Arbeitsvertrag: https://www.ihk.de/blueprint/servlet/resource/blob/2253458/e8be475b81287d6e591003cb249947f2/muster-fuer-einen-unbefristeten-arbeitsvertrag-data.pdf |

Not used: Bistum Mainz Mustermietvertrag (the link returned an HTML page, not a PDF).

Court clauses (`court.json`): each entry carries its court, file number and the URL where the wording was quoted.

import { t } from '@lingui/macro';
import { Alert, Collapse, Descriptions, Typography } from 'antd';
import { Patient } from 'fhir/r4b';

import { S as DocRefStyles } from 'src/containers/PatientDetails/dashboard/containers/DocRefContainer/DocRefContainer.styles';
import {
    parsePatientSummary,
    ResourcFetchInfo,
    sanitizeNarrative,
} from 'src/containers/PatientDetails/dashboard/containers/DocRefContainer/utils';

import { LoadedSummary } from './loader';
import { formatSummaryDate, getDocumentComposition, isSamePatient, patientLabel, summaryMetadata } from './metadata';
import { S } from './styles';

function ResourceInfo({ info }: { info: ResourcFetchInfo }) {
    return (
        <DocRefStyles.PatientSummaryItemContainer>
            <DocRefStyles.PatientSummaryItemText>{`Resource: ${info.resourceType}`}</DocRefStyles.PatientSummaryItemText>
            {info.main ? (
                <DocRefStyles.PatientSummaryItemText>{`Main info: ${info.main}`}</DocRefStyles.PatientSummaryItemText>
            ) : null}
            {info.additional ? (
                <DocRefStyles.PatientSummaryItemText>
                    {`Additional info: ${info.additional}`}
                </DocRefStyles.PatientSummaryItemText>
            ) : null}
        </DocRefStyles.PatientSummaryItemContainer>
    );
}

// Renders a stored or referenced AU PS document Bundle: its metadata, then each section's narrative with the
// section's entries underneath (the same layout as the $summary card).
// expectedPatient: when opened from a patient's chart, warn if the document is about someone else.
export function SummaryDocumentView({ summary, expectedPatient }: { summary: LoadedSummary; expectedPatient?: Patient }) {
    const { bundle, source } = summary;
    if (!getDocumentComposition(bundle)) {
        return <Alert type="error" message={t`The document Bundle has no Composition, so it cannot be displayed`} />;
    }
    const meta = summaryMetadata(bundle);
    const sections = parsePatientSummary(bundle);

    return (
        <S.Container>
            {expectedPatient && !isSamePatient(expectedPatient, meta.patient) ? (
                <Alert
                    type="error"
                    showIcon
                    message={t`This document is about a different patient`}
                    description={`${t`Opened from the chart of`} ${patientLabel(expectedPatient)}, ${t`but the document's subject is`} ${meta.patientLabel || t`not stated`}.`}
                />
            ) : null}
            {!meta.isPatientSummary ? (
                <Alert
                    type="warning"
                    showIcon
                    message={t`This document's Composition is not typed as a Patient Summary (LOINC 60591-5)`}
                />
            ) : null}
            <Descriptions size="small" column={1} bordered>
                <Descriptions.Item label={t`Title`}>{meta.title ?? '—'}</Descriptions.Item>
                <Descriptions.Item label={t`Date`}>{formatSummaryDate(meta.date) || '—'}</Descriptions.Item>
                <Descriptions.Item label={t`Author`}>{meta.authors.join('; ') || '—'}</Descriptions.Item>
                <Descriptions.Item label={t`Patient`}>{meta.patientLabel || '—'}</Descriptions.Item>
                {meta.custodian ? <Descriptions.Item label={t`Custodian`}>{meta.custodian}</Descriptions.Item> : null}
            </Descriptions>
            <S.Sections>
                {sections.map((item, index) => (
                    <Collapse
                        key={`${item.title}-${index}`}
                        items={[
                            {
                                key: `${item.title}-${index}`,
                                label: (
                                    <DocRefStyles.PatientSummaryItemContainer>
                                        <Typography.Text strong>{item.title}</Typography.Text>
                                        <DocRefStyles.Narrative
                                            dangerouslySetInnerHTML={{ __html: sanitizeNarrative(item.text) }}
                                        />
                                    </DocRefStyles.PatientSummaryItemContainer>
                                ),
                                children: (
                                    <DocRefStyles.ResourceFetchInfoContainer>
                                        {item.relatedResources.map((info, i) => (
                                            <ResourceInfo key={`${info.resourceId}-${i}`} info={info} />
                                        ))}
                                    </DocRefStyles.ResourceFetchInfoContainer>
                                ),
                            },
                        ]}
                    />
                ))}
            </S.Sections>
            <S.Source>{`${t`Retrieved from`}: ${source.join(' → ')}`}</S.Source>
        </S.Container>
    );
}

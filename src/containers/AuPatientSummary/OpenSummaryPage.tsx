import { t } from '@lingui/macro';
import { Alert, Button, Input } from 'antd';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Spinner } from '@beda.software/emr/components';
import { PageContainer } from '@beda.software/emr/dist/components/BaseLayout/PageContainer/index';
import { RenderRemoteData, useService } from '@beda.software/fhir-react';
import { isFailure, notAsked, success } from '@beda.software/remote-data';

import { resolveUrl } from './loader';
import { S } from './styles';
import { SummaryDocumentView } from './SummaryDocumentView';

// Scenario 3.3: retrieve an AU PS from an absolute or relative reference. Accepts a document Bundle,
// a DocumentReference (its attachment is followed, inline or by URL), a Composition (via $document) or a Binary.
// The reference lives in the page URL (?url=...), so the view itself can be shared as a link.
export function OpenSummaryPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const url = searchParams.get('url') ?? '';
    const [input, setInput] = useState(url);

    const [response] = useService(async () => {
        if (!url) {
            return success(undefined);
        }
        const result = await resolveUrl(url);
        if (isFailure(result)) {
            console.error(`Could not retrieve the AU PS at ${url}`, result.error);
        }

        return result;
    }, [url]);

    const submit = () => input.trim() && setSearchParams({ url: input.trim() });

    return (
        <PageContainer title={t`Open a Patient Summary`}>
            <S.Page>
                <S.OpenForm>
                    <Input
                        placeholder={t`Bundle/123, DocumentReference/abc, Composition/xyz/$document or https://server/fhir/Bundle/123`}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onPressEnter={submit}
                    />
                    <Button type="primary" disabled={!input.trim()} onClick={submit}>
                        {t`Open`}
                    </Button>
                </S.OpenForm>
                <RenderRemoteData
                    remoteData={url ? response : notAsked}
                    renderLoading={Spinner}
                    renderFailure={(error) => <Alert type="error" message={String(error)} />}
                >
                    {(summary) => (summary ? <SummaryDocumentView summary={summary} /> : <></>)}
                </RenderRemoteData>
            </S.Page>
        </PageContainer>
    );
}

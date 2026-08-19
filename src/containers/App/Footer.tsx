import { t } from '@lingui/macro';
import styled from 'styled-components';

import { Text } from '@beda.software/emr/dist/components/Typography';

const S = {
    Footer: styled.footer`
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 64px;
        display: flex;
        align-items: center;
        justify-content: center;

        --footer-text: ${({ theme }) => theme.neutralPalette.gray_7};
        --footer-link-active: ${({ theme }) => theme.primaryPalette.bcp_6};
    `,
    Content: styled.div`
        color: var(--footer-text);
        font-size: 14px;
        line-height: 22px;
    `,
    Link: styled.a`
        color: var(--footer-text);
        transition: color 0.2s;
        text-decoration: underline;

        &:hover {
            color: var(--footer-link-active);
            text-decoration: underline;
        }
    `,
    Text: styled(Text)`
        color: var(--footer-text);
        font-size: 14px;
        line-height: 22px;
    `,
};

export function AppFooter() {
    return (
        <S.Footer>
            <S.Content>
                <S.Text>
                    {__APP_VERSION__} {t`Made with`} &#10084;&#65039; {t`by`}{' '}
                </S.Text>
                <S.Link href="https://beda.software/emr" target="_blank" rel="noreferrer">
                    Beda Software
                </S.Link>
            </S.Content>
        </S.Footer>
    );
}

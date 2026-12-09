import styled from 'styled-components';

export const S = {
    Container: styled.div`
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 24px;
    `,
    LaunchUri: styled.div`
        max-width: 480px;
        word-break: break-all;
    `,
    LaunchClaims: styled.div`
        margin-top: 12px;

        pre {
            margin: 4px 0;
            font-size: 12px;
            white-space: pre-wrap;
        }
    `,
};

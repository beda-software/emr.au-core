import styled from 'styled-components';

export const S = {
    Container: styled.div`
        display: flex;
        flex-direction: column;
        gap: 16px;
    `,
    Sections: styled.div`
        display: flex;
        flex-direction: column;
        gap: 10px;
    `,
    Source: styled.div`
        color: ${({ theme }) => theme.neutral.secondaryText};
        font-size: 12px;
        word-break: break-all;
    `,
    OpenForm: styled.div`
        display: flex;
        gap: 8px;
    `,
    Page: styled.div`
        display: flex;
        flex-direction: column;
        gap: 16px;
    `,
};
